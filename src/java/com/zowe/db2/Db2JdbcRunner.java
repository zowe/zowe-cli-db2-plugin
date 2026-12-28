/*
* This program and the accompanying materials are made available under the terms of the *
* Eclipse Public License v2.0 which accompanies this distribution, and is available at *
* https://www.eclipse.org/legal/epl-v20.html                                      *
*                                                                                 *
* SPDX-License-Identifier: EPL-2.0                                                *
*                                                                                 *
* Copyright Contributors to the Zowe Project.                                     *
*                                                                                 *
*/

package com.zowe.db2;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

/**
 * CLI runner for IBM Db2 JDBC operations.
 * Communicates with the Node.js Zowe CLI plugin over stdin (JSON input) and stdout (JSON output).
 */
public class Db2JdbcRunner {

    public static final int DB2_PARM_INPUT = 1;
    public static final int DB2_PARM_OUTPUT = 2;
    public static final int DB2_PARM_INOUT = 3;

    public static void main(String[] args) {
        if (args.length < 1) {
            outputError("No action specified", -1, "00000");
            System.exit(1);
            return;
        }

        String action = args[0];
        try {
            // Read input JSON from stdin
            String inputJson = readStdin();
            Map<String, Object> input = JsonParser.parseObject(inputJson);

            switch (action) {
                case "execute":
                    handleExecute(input);
                    break;
                case "call":
                    handleCall(input);
                    break;
                case "getMeta":
                    handleGetMeta(input);
                    break;
                case "rows":
                    handleRows(input);
                    break;
                case "test":
                    handleTest(input);
                    break;
                default:
                    outputError("Unknown action: " + action, -1, "00000");
                    System.exit(1);
            }
        } catch (SQLException e) {
            outputSqlError(e);
            System.exit(1);
        } catch (Throwable t) {
            outputError(t.getMessage() != null ? t.getMessage() : t.toString(), -1, "00000");
            System.exit(1);
        }
    }

    private static String readStdin() throws Exception {
        BufferedReader reader = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) {
            sb.append(line).append("\n");
        }
        return sb.toString().trim();
    }

    private static Connection getConnection(Map<String, Object> input) throws Exception {
        String hostname = (String) input.get("hostname");
        Object portObj = input.get("port");
        int port = portObj instanceof Number ? ((Number) portObj).intValue() : Integer.parseInt(String.valueOf(portObj));
        String database = (String) input.get("database");
        String user = (String) input.get("user");
        String password = (String) input.get("password");
        String sslFile = (String) input.get("sslFile");

        String url = "jdbc:db2://" + hostname + ":" + port + "/" + database;
        Properties props = new Properties();
        if (user != null) {
            props.setProperty("user", user);
        }
        if (password != null) {
            props.setProperty("password", password);
        }
        if (sslFile != null && !sslFile.trim().isEmpty()) {
            props.setProperty("sslConnection", "true");
            props.setProperty("sslCertLocation", sslFile);
        }

        try {
            Class.forName("com.ibm.db2.jcc.DB2Driver");
        } catch (ClassNotFoundException e) {
            // Try fallback
        }

        return DriverManager.getConnection(url, props);
    }

    private static void handleExecute(Map<String, Object> input) throws Exception {
        String query = (String) input.get("query");
        @SuppressWarnings("unchecked")
        List<Object> parameters = (List<Object>) input.get("parameters");

        List<List<Map<String, Object>>> allResults = new ArrayList<>();

        try (Connection conn = getConnection(input)) {
            if (parameters != null && !parameters.isEmpty()) {
                // Parameterized execution
                try (PreparedStatement pstmt = conn.prepareStatement(query)) {
                    bindParameters(pstmt, parameters);
                    boolean hasResultSet = pstmt.execute();
                    processResults(pstmt, hasResultSet, allResults);
                }
            } else {
                // Multiple or single statements
                List<String> statements = splitStatements(query);
                for (String sql : statements) {
                    if (sql.trim().isEmpty()) continue;
                    try (Statement stmt = conn.createStatement()) {
                        boolean hasResultSet = stmt.execute(sql);
                        processResults(stmt, hasResultSet, allResults);
                    }
                }
            }
        }

        System.out.println(JsonBuilder.toJson(allResults));
    }

    private static void processResults(Statement stmt, boolean initialHasResultSet, List<List<Map<String, Object>>> allResults) throws SQLException {
        boolean hasRs = initialHasResultSet;
        int updateCount;
        while (true) {
            if (hasRs) {
                try (ResultSet rs = stmt.getResultSet()) {
                    allResults.add(fetchRows(rs));
                }
            } else {
                updateCount = stmt.getUpdateCount();
                if (updateCount == -1) {
                    break;
                }
            }
            hasRs = stmt.getMoreResults();
            if (!hasRs && stmt.getUpdateCount() == -1) {
                break;
            }
        }
    }

    private static void handleCall(Map<String, Object> input) throws Exception {
        String routine = (String) input.get("routine");
        @SuppressWarnings("unchecked")
        List<Object> parameters = (List<Object>) input.get("parameters");

        Map<String, Object> response = new HashMap<>();
        List<Object> results = new ArrayList<>();

        String callSql = routine.trim().toUpperCase().startsWith("CALL ") ? routine : "CALL " + routine;

        try (Connection conn = getConnection(input)) {
            try (CallableStatement cstmt = conn.prepareCall(callSql)) {
                List<Integer> outParamIndices = new ArrayList<>();
                if (parameters != null) {
                    for (int i = 0; i < parameters.size(); i++) {
                        int paramIndex = i + 1;
                        @SuppressWarnings("unchecked")
                        Map<String, Object> param = (Map<String, Object>) parameters.get(i);
                        Object paramTypeObj = param.get("ParamType");
                        int paramType = paramTypeObj instanceof Number ? ((Number) paramTypeObj).intValue() : DB2_PARM_INPUT;
                        Object data = param.get("Data");

                        if (paramType == DB2_PARM_OUTPUT) {
                            cstmt.registerOutParameter(paramIndex, Types.VARCHAR);
                            outParamIndices.add(paramIndex);
                        } else if (paramType == DB2_PARM_INOUT) {
                            cstmt.registerOutParameter(paramIndex, Types.VARCHAR);
                            outParamIndices.add(paramIndex);
                            cstmt.setObject(paramIndex, data);
                        } else {
                            cstmt.setObject(paramIndex, data);
                        }
                    }
                }

                boolean hasResultSet = cstmt.execute();

                // 1. Extract OUT and INOUT parameters first (matching ODBC behavior)
                for (int paramIndex : outParamIndices) {
                    Object outVal = cstmt.getObject(paramIndex);
                    results.add(outVal != null ? String.valueOf(outVal) : null);
                }

                // 2. Extract ResultSets
                while (true) {
                    if (hasResultSet) {
                        try (ResultSet rs = cstmt.getResultSet()) {
                            results.add(fetchRowsAsArrays(rs));
                        }
                    }
                    hasResultSet = cstmt.getMoreResults();
                    if (!hasResultSet && cstmt.getUpdateCount() == -1) {
                        break;
                    }
                }
            }
        }

        response.put("success", true);
        response.put("results", results);
        System.out.println(JsonBuilder.toJson(response));
    }

    private static void handleGetMeta(Map<String, Object> input) throws Exception {
        String databaseName = (String) input.get("databaseName");
        String tableName = (String) input.get("tableName");

        List<Map<String, Object>> columnsList = new ArrayList<>();

        try (Connection conn = getConnection(input)) {
            DatabaseMetaData dbMeta = conn.getMetaData();

            // Try with original case, upper case, and null catalog
            ResultSet rs = dbMeta.getColumns(null, databaseName, tableName, null);
            if (!rs.isBeforeFirst()) {
                rs.close();
                rs = dbMeta.getColumns(null, databaseName != null ? databaseName.toUpperCase() : null, tableName.toUpperCase(), null);
            }

            int position = 1;
            while (rs.next()) {
                Map<String, Object> col = new HashMap<>();
                col.put("TABLE_CAT", rs.getString("TABLE_CAT"));
                col.put("TABLE_SCHEM", rs.getString("TABLE_SCHEM"));
                col.put("TABLE_NAME", rs.getString("TABLE_NAME"));
                col.put("COLUMN_NAME", rs.getString("COLUMN_NAME"));
                col.put("DATA_TYPE", rs.getInt("DATA_TYPE"));
                col.put("TYPE_NAME", rs.getString("TYPE_NAME"));
                col.put("COLUMN_SIZE", rs.getInt("COLUMN_SIZE"));
                col.put("BUFFER_LENGTH", rs.getInt("COLUMN_SIZE"));
                col.put("DECIMAL_DIGITS", rs.getInt("DECIMAL_DIGITS"));
                col.put("NUM_PREC_RADIX", rs.getInt("NUM_PREC_RADIX"));
                col.put("NULLABLE", rs.getInt("NULLABLE"));
                col.put("REMARKS", rs.getString("REMARKS"));
                col.put("COLUMN_DEF", rs.getString("COLUMN_DEF"));
                col.put("SQL_DATA_TYPE", rs.getInt("DATA_TYPE"));
                col.put("SQL_DATETIME_SUB", null);
                col.put("CHAR_OCTET_LENGTH", rs.getInt("CHAR_OCTET_LENGTH"));
                col.put("ORDINAL_POSITION", rs.getInt("ORDINAL_POSITION") > 0 ? rs.getInt("ORDINAL_POSITION") : position);
                col.put("IS_NULLABLE", rs.getString("IS_NULLABLE"));
                columnsList.add(col);
                position++;
            }
            rs.close();

            // If still empty, query SELECT * FROM schema.table WHERE 1=0
            if (columnsList.isEmpty()) {
                String fallbackQuery = "SELECT * FROM " + (databaseName != null ? databaseName + "." : "") + tableName + " WHERE 1=0";
                try (Statement stmt = conn.createStatement();
                     ResultSet qrs = stmt.executeQuery(fallbackQuery)) {
                    ResultSetMetaData md = qrs.getMetaData();
                    for (int i = 1; i <= md.getColumnCount(); i++) {
                        Map<String, Object> col = new HashMap<>();
                        col.put("TABLE_CAT", null);
                        col.put("TABLE_SCHEM", databaseName);
                        col.put("TABLE_NAME", tableName);
                        col.put("COLUMN_NAME", md.getColumnLabel(i));
                        col.put("DATA_TYPE", md.getColumnType(i));
                        col.put("TYPE_NAME", md.getColumnTypeName(i));
                        col.put("COLUMN_SIZE", md.getColumnDisplaySize(i));
                        col.put("BUFFER_LENGTH", md.getColumnDisplaySize(i));
                        col.put("DECIMAL_DIGITS", md.getScale(i));
                        col.put("NUM_PREC_RADIX", 10);
                        col.put("NULLABLE", md.isNullable(i));
                        col.put("REMARKS", null);
                        col.put("COLUMN_DEF", null);
                        col.put("SQL_DATA_TYPE", md.getColumnType(i));
                        col.put("SQL_DATETIME_SUB", null);
                        col.put("CHAR_OCTET_LENGTH", md.getColumnDisplaySize(i));
                        col.put("ORDINAL_POSITION", i);
                        col.put("IS_NULLABLE", md.isNullable(i) == ResultSetMetaData.columnNullable ? "YES" : "NO");
                        columnsList.add(col);
                    }
                }
            }
        }

        System.out.println(JsonBuilder.toJson(columnsList));
    }

    private static void handleRows(Map<String, Object> input) throws Exception {
        String databaseName = (String) input.get("databaseName");
        String tableName = (String) input.get("tableName");
        @SuppressWarnings("unchecked")
        List<String> columns = (List<String>) input.get("columns");

        String colList = (columns != null && !columns.isEmpty()) ? String.join(", ", columns) : "*";
        String tableRef = (databaseName != null && !databaseName.isEmpty()) ? databaseName + "." + tableName : tableName;
        String query = "SELECT " + colList + " FROM " + tableRef;

        List<Map<String, Object>> rows = new ArrayList<>();
        try (Connection conn = getConnection(input);
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(query)) {
            rows = fetchRows(rs);
        }

        System.out.println(JsonBuilder.toJson(rows));
    }

    private static void handleTest(Map<String, Object> input) throws Exception {
        try (Connection conn = getConnection(input)) {
            Map<String, Object> res = new HashMap<>();
            res.put("connected", true);
            res.put("databaseProductVersion", conn.getMetaData().getDatabaseProductVersion());
            System.out.println(JsonBuilder.toJson(res));
        }
    }

    private static void bindParameters(PreparedStatement pstmt, List<Object> parameters) throws SQLException {
        for (int i = 0; i < parameters.size(); i++) {
            int paramIndex = i + 1;
            Object paramObj = parameters.get(i);
            if (paramObj instanceof Map) {
                @SuppressWarnings("unchecked")
                Map<String, Object> param = (Map<String, Object>) paramObj;
                Object data = param.get("Data");
                pstmt.setObject(paramIndex, data);
            } else {
                pstmt.setObject(paramIndex, paramObj);
            }
        }
    }

    private static List<Map<String, Object>> fetchRows(ResultSet rs) throws SQLException {
        List<Map<String, Object>> rows = new ArrayList<>();
        ResultSetMetaData md = rs.getMetaData();
        int colCount = md.getColumnCount();

        while (rs.next()) {
            Map<String, Object> row = new HashMap<>();
            for (int i = 1; i <= colCount; i++) {
                String colName = md.getColumnLabel(i);
                Object val = rs.getObject(i);
                if (val instanceof java.sql.Date || val instanceof java.sql.Time || val instanceof java.sql.Timestamp) {
                    val = val.toString();
                }
                row.put(colName, val);
            }
            rows.add(row);
        }
        return rows;
    }

    private static List<List<Object>> fetchRowsAsArrays(ResultSet rs) throws SQLException {
        List<List<Object>> rows = new ArrayList<>();
        ResultSetMetaData md = rs.getMetaData();
        int colCount = md.getColumnCount();

        while (rs.next()) {
            List<Object> row = new ArrayList<>();
            for (int i = 1; i <= colCount; i++) {
                Object val = rs.getObject(i);
                if (val instanceof java.sql.Date || val instanceof java.sql.Time || val instanceof java.sql.Timestamp) {
                    val = val.toString();
                }
                row.add(val);
            }
            rows.add(row);
        }
        return rows;
    }

    private static List<String> splitStatements(String sqlScript) {
        List<String> list = new ArrayList<>();
        if (sqlScript == null) return list;

        StringBuilder current = new StringBuilder();
        boolean inSingleQuote = false;
        boolean inDoubleQuote = false;

        for (int i = 0; i < sqlScript.length(); i++) {
            char c = sqlScript.charAt(i);

            if (c == '\'' && !inDoubleQuote) {
                inSingleQuote = !inSingleQuote;
            } else if (c == '"' && !inSingleQuote) {
                inDoubleQuote = !inDoubleQuote;
            }

            if (c == ';' && !inSingleQuote && !inDoubleQuote) {
                String stmt = current.toString().trim();
                if (!stmt.isEmpty()) {
                    list.add(stmt);
                }
                current.setLength(0);
            } else {
                current.append(c);
            }
        }

        String remaining = current.toString().trim();
        if (!remaining.isEmpty()) {
            list.add(remaining);
        }
        return list;
    }

    private static void outputSqlError(SQLException e) {
        Map<String, Object> err = new HashMap<>();
        err.put("error", true);
        err.put("driverType", "jdbc");
        err.put("message", e.getMessage() != null ? e.getMessage() : e.toString());
        err.put("sqlcode", e.getErrorCode());
        err.put("state", e.getSQLState() != null ? e.getSQLState() : "00000");
        System.err.println(JsonBuilder.toJson(err));
    }

    private static void outputError(String message, int sqlcode, String state) {
        Map<String, Object> err = new HashMap<>();
        err.put("error", true);
        err.put("driverType", "jdbc");
        err.put("message", message);
        err.put("sqlcode", sqlcode);
        err.put("state", state);
        System.err.println(JsonBuilder.toJson(err));
    }

    /**
     * Lightweight JSON Builder
     */
    public static class JsonBuilder {
        public static String toJson(Object obj) {
            if (obj == null) return "null";
            if (obj instanceof String) return quote((String) obj);
            if (obj instanceof Number || obj instanceof Boolean) return String.valueOf(obj);
            if (obj instanceof Map) {
                @SuppressWarnings("unchecked")
                Map<String, Object> map = (Map<String, Object>) obj;
                StringBuilder sb = new StringBuilder("{");
                boolean first = true;
                for (Map.Entry<String, Object> entry : map.entrySet()) {
                    if (!first) sb.append(",");
                    first = false;
                    sb.append(quote(entry.getKey())).append(":").append(toJson(entry.getValue()));
                }
                sb.append("}");
                return sb.toString();
            }
            if (obj instanceof List) {
                @SuppressWarnings("unchecked")
                List<Object> list = (List<Object>) obj;
                StringBuilder sb = new StringBuilder("[");
                boolean first = true;
                for (Object item : list) {
                    if (!first) sb.append(",");
                    first = false;
                    sb.append(toJson(item));
                }
                sb.append("]");
                return sb.toString();
            }
            return quote(obj.toString());
        }

        private static String quote(String s) {
            if (s == null) return "null";
            StringBuilder sb = new StringBuilder("\"");
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                switch (c) {
                    case '"': sb.append("\\\""); break;
                    case '\\': sb.append("\\\\"); break;
                    case '\b': sb.append("\\b"); break;
                    case '\f': sb.append("\\f"); break;
                    case '\n': sb.append("\\n"); break;
                    case '\r': sb.append("\\r"); break;
                    case '\t': sb.append("\\t"); break;
                    default:
                        if (c < ' ') {
                            sb.append(String.format("\\u%04x", (int) c));
                        } else {
                            sb.append(c);
                        }
                }
            }
            sb.append("\"");
            return sb.toString();
        }
    }

    /**
     * Lightweight JSON Parser
     */
    public static class JsonParser {
        private final String src;
        private int pos = 0;

        public JsonParser(String src) {
            this.src = src != null ? src.trim() : "";
        }

        public static Map<String, Object> parseObject(String json) {
            if (json == null || json.trim().isEmpty()) return new HashMap<>();
            return (Map<String, Object>) new JsonParser(json).parseValue();
        }

        public Object parseValue() {
            skipWhitespace();
            if (pos >= src.length()) return null;
            char c = src.charAt(pos);
            if (c == '{') return parseObj();
            if (c == '[') return parseArr();
            if (c == '"') return parseStr();
            if (c == 't' || c == 'f') return parseBool();
            if (c == 'n') return parseNull();
            return parseNum();
        }

        private Map<String, Object> parseObj() {
            Map<String, Object> map = new HashMap<>();
            pos++; // skip '{'
            skipWhitespace();
            if (pos < src.length() && src.charAt(pos) == '}') {
                pos++;
                return map;
            }
            while (pos < src.length()) {
                skipWhitespace();
                String key = parseStr();
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ':') pos++;
                skipWhitespace();
                Object val = parseValue();
                map.put(key, val);
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ',') {
                    pos++;
                } else if (pos < src.length() && src.charAt(pos) == '}') {
                    pos++;
                    break;
                }
            }
            return map;
        }

        private List<Object> parseArr() {
            List<Object> list = new ArrayList<>();
            pos++; // skip '['
            skipWhitespace();
            if (pos < src.length() && src.charAt(pos) == ']') {
                pos++;
                return list;
            }
            while (pos < src.length()) {
                skipWhitespace();
                list.add(parseValue());
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ',') {
                    pos++;
                } else if (pos < src.length() && src.charAt(pos) == ']') {
                    pos++;
                    break;
                }
            }
            return list;
        }

        private String parseStr() {
            pos++; // skip leading '"'
            StringBuilder sb = new StringBuilder();
            while (pos < src.length()) {
                char c = src.charAt(pos++);
                if (c == '"') break;
                if (c == '\\') {
                    if (pos >= src.length()) break;
                    char esc = src.charAt(pos++);
                    switch (esc) {
                        case '"': sb.append('"'); break;
                        case '\\': sb.append('\\'); break;
                        case '/': sb.append('/'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'n': sb.append('\n'); break;
                        case 'r': sb.append('\r'); break;
                        case 't': sb.append('\t'); break;
                        case 'u':
                            if (pos + 4 <= src.length()) {
                                String hex = src.substring(pos, pos + 4);
                                sb.append((char) Integer.parseInt(hex, 16));
                                pos += 4;
                            }
                            break;
                        default: sb.append(esc);
                    }
                } else {
                    sb.append(c);
                }
            }
            return sb.toString();
        }

        private Boolean parseBool() {
            if (src.startsWith("true", pos)) {
                pos += 4;
                return true;
            }
            if (src.startsWith("false", pos)) {
                pos += 5;
                return false;
            }
            return false;
        }

        private Object parseNull() {
            if (src.startsWith("null", pos)) {
                pos += 4;
            }
            return null;
        }

        private Number parseNum() {
            int start = pos;
            if (pos < src.length() && (src.charAt(pos) == '-' || src.charAt(pos) == '+')) pos++;
            while (pos < src.length() && (Character.isDigit(src.charAt(pos)) || src.charAt(pos) == '.' || src.charAt(pos) == 'e' || src.charAt(pos) == 'E')) {
                pos++;
            }
            String numStr = src.substring(start, pos);
            if (numStr.contains(".") || numStr.contains("e") || numStr.contains("E")) {
                return Double.parseDouble(numStr);
            }
            try {
                return Long.parseLong(numStr);
            } catch (NumberFormatException e) {
                return Double.parseDouble(numStr);
            }
        }

        private void skipWhitespace() {
            while (pos < src.length() && Character.isWhitespace(src.charAt(pos))) {
                pos++;
            }
        }
    }
}
