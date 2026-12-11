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

jest.mock("ibm_db");
const ibm_db = require("ibm_db");

import { ExportTableSQL } from "../../src";
import * as C from "../Db2TestConstants";

describe("ExportTable", () => {

    let exportSQL: ExportTableSQL;

    beforeEach(async () => {
        ibm_db.__setMockColumns(C.COLUMNS);
        ibm_db.__setMockResults(C.ROWS);
        exportSQL = new ExportTableSQL(C.SESSION, C.DATABASE_NAME, C.TABLE_NAME);
        await exportSQL.init();
    });

    describe("escape", () => {

        it("should return 'NULL' for null values", () => {
            expect(exportSQL.escape("V", null)).toBe("NULL");
        });

        it("should add quotes for CHAR column type", () => {
            expect(exportSQL.escape("C", C.ROWS[0].C)).toBe(`'${C.ROWS[0].C}'`);
        });

        it("should add quotes for VARCHAR column type", () => {
            expect(exportSQL.escape("V", C.ROWS[0].V)).toBe(`'${C.ROWS[0].V}'`);
        });

        it("should add quotes for DATE column type", () => {
            expect(exportSQL.escape("D", C.ROWS[0].D)).toBe(`'${C.ROWS[0].D}'`);
        });

        it("should add quotes for TIME column type", () => {
            expect(exportSQL.escape("T", C.ROWS[0].T)).toBe(`'${C.ROWS[0].T}'`);
        });

        it("should add quotes for TIMESTAMP column type", () => {
            expect(exportSQL.escape("S", C.ROWS[0].S)).toBe(`'${C.ROWS[0].S}'`);
        });

        it("should add quotes for CLOB column type", () => {
            expect(exportSQL.escape("CL", C.ROWS[0].CL)).toBe(`'${C.ROWS[0].CL.replaceAll("'", "''")}'`);
        });

        it("should escape quotes for string value", () => {
            const valWithQuotes = C.ROWS[0].V + "'TEST";
            expect(exportSQL.escape("V", valWithQuotes)).toBe(`'${C.ROWS[0].V}''TEST'`);
        });

        it("should throw an error if a Buffer is provided", () => {
            let err;
            try {
                expect(exportSQL.escape("V", Buffer.from("Buffering"))).toBe(`'${C.ROWS[0].V}''TEST'`);
            } catch (e) {
                err = e;
            }
            expect(err).toBeDefined();
            expect(err.message).toBe("Expect Error: Buffers are not supported by this method.");
        });

        it.each<string>([
            "SI", "IA", "I", "BI", "DEC", "N", "DF", "R", "DUB"
        ])("should not escape numeric column %s", (columnName: string) => {
            for (const row of C.ROWS) {
                expect(exportSQL.escape(columnName, row[columnName])).toBe(row[columnName]);
            }
        });
    });

    describe("buildInsertStatement", () => {
        it("should create an INSERT SQL statement", () => {
            const insert = exportSQL.buildInsertStatement(C.ROWS[0]);
            expect(insert).toMatchSnapshot();
        });
    });

    describe("getTableMeta", () => {
        it("should return a table meta data", async () => {
            const meta = await exportSQL.getTableMeta();
            expect(meta).toEqual(C.COLUMNS);
        });
    });

    describe("getColumnMeta", () => {
        it("should provide column meta data by column name", () => {
            for (const column of C.COLUMNS) {
                const meta = exportSQL.getColumnMeta(column.COLUMN_NAME);
                expect(meta).toEqual(column);
            }
        });
    });

    describe("getColumnNames", () => {
        it("should be able to extract column names", () => {
            const columnNames = exportSQL.getColumnNames();
            expect(columnNames.length).toBe(C.COLUMNS.length);
            expect(columnNames).toMatchSnapshot();
        });
    });

    describe("rows", () => {
        it("should return rows one by one", () => {
            const rows: any[] = [];
            let err;
            let row;

            try {
                const exporter = exportSQL.rows();
                while (!(row = exporter.next()).done) {
                    rows.push(row.value);
                }
            }
            catch (e) {
                err = e;
            }

            expect(err).toBeUndefined();
            expect(rows.length).toBe(C.ROWS.length);
            expect(rows).toEqual(C.ROWS);
        });
    });

    describe("export", () => {
        it("should return the table's rows as an SQL INSERT statements", () => {
            const inserts: string[] = [];
            let err;

            let row;
            try {
                const exporter = exportSQL.export();
                while (!(row = exporter.next()).done) {
                    inserts.push(row.value);
                }
            }
            catch (e) {
                err = e;
            }

            expect(err).toBeUndefined();
            expect(inserts.length).toBe(C.ROWS.length);
            expect(inserts).toMatchSnapshot();
        });

        it("should raise an imperative error if an error is thrown", () => {
            let err;
            const expectedMsg = "A bad error happened";
            jest.spyOn(exportSQL, "rows").mockImplementation(() => { throw new Error(expectedMsg); });
            try {
                const iter = exportSQL.export();
                iter.next();
            }
            catch (e) {
                err = e;
            }

            expect(err).not.toBeUndefined();
            expect(err.message).toBe("Error: " + expectedMsg);
        });
    });

    describe("JDBC pathway", () => {
        it("should export a table using JDBC when driverType is jdbc", async () => {
            const { JdbcExecutor } = require("../../src/api/jdbc/JdbcExecutor");
            const metaSpy = jest.spyOn(JdbcExecutor, "getTableMeta").mockReturnValue(C.COLUMNS);
            const rowsSpy = jest.spyOn(JdbcExecutor, "getTableRows").mockReturnValue(C.ROWS);

            const jdbcSession = {
                ...C.SESSION,
                driverType: "jdbc",
            };

            const exporter = new ExportTableSQL(jdbcSession, C.DATABASE_NAME, C.TABLE_NAME);
            await exporter.init();

            const result: string[] = [];
            let statement;
            const statements = exporter.export();
            while (!(statement = statements.next()).done) {
                result.push(statement.value);
            }

            expect(metaSpy).toHaveBeenCalledWith(jdbcSession, C.DATABASE_NAME, C.TABLE_NAME);
            expect(result.length).toBe(C.ROWS.length);
            metaSpy.mockRestore();
            rowsSpy.mockRestore();
        });
    });
});
