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

import * as child_process from "child_process";
import * as fs from "fs";
import * as path from "path";
import { ImperativeError } from "@zowe/imperative";
import { IDB2Session } from "../../rest/session/doc/IDB2Session";
import { IDB2Parameter } from "../doc/IDB2Parameter";
import { IDB2Response } from "../doc/IDB2Response";
import { IDB2Column } from "../doc/IDB2Column";
import { DB2Error } from "../DB2Error";

const DEFAULT_MAX_BUFFER_MB = 50;
const BYTES_PER_KB = 1024;
const KB_PER_MB = 1024;
const MAX_BUFFER_SIZE = DEFAULT_MAX_BUFFER_MB * BYTES_PER_KB * KB_PER_MB;

/**
 * Class to handle execution of DB2 queries and operations using the JDBC driver via Java.
 * @export
 * @class JdbcExecutor
 */
export class JdbcExecutor {

    /**
     * Java runner class name
     */
    public static readonly RUNNER_CLASS = "com.zowe.db2.Db2JdbcRunner";

    /**
     * Maximum buffer size for child process output (50MB)
     */
    private static readonly MAX_BUFFER = MAX_BUFFER_SIZE;

    /**
     * Execute SQL query using JDBC
     * @param {IDB2Session} session DB2 session parameters
     * @param {string} sql SQL query to execute
     * @param {IDB2Parameter[]} parameters Optional SQL parameters
     * @returns {any[][]} Array of result sets
     */
    public static executeSQL(session: IDB2Session, sql: string, parameters?: IDB2Parameter[]): any[] {
        const payload = {
            hostname: session.hostname,
            port: session.port,
            database: session.database,
            user: session.user,
            password: session.password,
            sslFile: session.sslFile,
            query: sql,
            parameters: parameters || [],
        };
        return JdbcExecutor.runJava(session, "execute", payload);
    }

    /**
     * Call a stored procedure using JDBC
     * @param {IDB2Session} session DB2 session parameters
     * @param {string} routineName Name of the stored procedure
     * @param {IDB2Parameter[]} parameters Optional parameters
     * @returns {IDB2Response} Response object
     */
    public static callSP(session: IDB2Session, routineName: string, parameters?: IDB2Parameter[]): IDB2Response {
        const payload = {
            hostname: session.hostname,
            port: session.port,
            database: session.database,
            user: session.user,
            password: session.password,
            sslFile: session.sslFile,
            routine: routineName,
            parameters: parameters || [],
        };
        return JdbcExecutor.runJava(session, "call", payload) as IDB2Response;
    }

    /**
     * Retrieve table column metadata using JDBC
     * @param {IDB2Session} session DB2 session parameters
     * @param {string} databaseName Database/schema name
     * @param {string} tableName Table name
     * @returns {IDB2Column[]} Column metadata list
     */
    public static getTableMeta(session: IDB2Session, databaseName: string, tableName: string): IDB2Column[] {
        const payload = {
            hostname: session.hostname,
            port: session.port,
            database: session.database,
            user: session.user,
            password: session.password,
            sslFile: session.sslFile,
            databaseName,
            tableName,
        };
        return JdbcExecutor.runJava(session, "getMeta", payload) as IDB2Column[];
    }

    /**
     * Retrieve table rows using JDBC
     * @param {IDB2Session} session DB2 session parameters
     * @param {string} databaseName Database/schema name
     * @param {string} tableName Table name
     * @param {string[]} columns List of columns to retrieve
     * @returns {any[]} List of row objects
     */
    public static getTableRows(session: IDB2Session, databaseName: string, tableName: string, columns?: string[]): any[] {
        const payload = {
            hostname: session.hostname,
            port: session.port,
            database: session.database,
            user: session.user,
            password: session.password,
            sslFile: session.sslFile,
            databaseName,
            tableName,
            columns: columns || [],
        };
        return JdbcExecutor.runJava(session, "rows", payload) as any[];
    }

    /**
     * Locate the Java executable
     * @returns {string} Path to java executable or "java"
     */
    public static findJavaExecutable(): string {
        if (process.env.JAVA_HOME) {
            const javaBin = path.join(
                process.env.JAVA_HOME,
                "bin",
                process.platform === "win32" ? "java.exe" : "java"
            );
            if (fs.existsSync(javaBin)) {
                return javaBin;
            }
        }
        return "java";
    }

    /**
     * Locate the runner classes directory
     * @returns {string} Directory containing runner .class files
     */
    public static findRunnerClasspath(): string {
        const candidatePaths = [
            path.resolve(__dirname, "../../java"),
            path.resolve(__dirname, "../../../lib/java"),
            path.resolve(__dirname, "../../lib/java"),
            path.resolve(__dirname, "../java"),
            path.resolve(__dirname, "../../../src/java"),
        ];

        for (const candidate of candidatePaths) {
            const classFile = path.join(candidate, "com", "zowe", "db2", "Db2JdbcRunner.class");
            if (fs.existsSync(classFile)) {
                return candidate;
            }
        }

        // Return default lib/java if not found yet
        return path.resolve(__dirname, "../../../lib/java");
    }

    /**
     * Build the full Java classpath for running JDBC queries
     * @param {IDB2Session} session DB2 session parameters
     * @returns {string} Combined classpath string
     */
    public static buildClasspath(session: IDB2Session): string {
        const cpDelimiter = process.platform === "win32" ? ";" : ":";
        const cpEntries: string[] = [];

        // 1. Add runner classes
        const runnerCp = JdbcExecutor.findRunnerClasspath();
        if (fs.existsSync(runnerCp)) {
            cpEntries.push(runnerCp);
        }

        // 2. Add driver path from session if specified
        if (session.driverPath && session.driverPath.trim().length > 0) {
            JdbcExecutor.addDriverPathEntries(session.driverPath, cpEntries);
        }

        // 3. Add from DB2_JDBC_DRIVER_PATH or DB2_JCC_DIR environment variables
        const envDriverPath = process.env.DB2_JDBC_DRIVER_PATH || process.env.DB2_JCC_DIR;
        if (envDriverPath) {
            JdbcExecutor.addDriverPathEntries(envDriverPath, cpEntries);
        }

        // 4. Add from DB2_HOME environment variable
        if (process.env.DB2_HOME) {
            const db2JavaDir = path.join(process.env.DB2_HOME, "java");
            if (fs.existsSync(db2JavaDir)) {
                JdbcExecutor.addDriverPathEntries(db2JavaDir, cpEntries);
            }
        }

        // 5. Add existing CLASSPATH environment variable
        if (process.env.CLASSPATH) {
            cpEntries.push(process.env.CLASSPATH);
        }

        return cpEntries.join(cpDelimiter);
    }

    /**
     * Helper to add file or directory of jars to classpath entries
     * @private
     */
    private static addDriverPathEntries(targetPath: string, cpEntries: string[]): void {
        const pathParts = targetPath.split(process.platform === "win32" ? ";" : ":");
        for (const part of pathParts) {
            const trimmed = part.trim();
            if (!trimmed) continue;
            if (fs.existsSync(trimmed)) {
                const stat = fs.statSync(trimmed);
                if (stat.isDirectory()) {
                    const files = fs.readdirSync(trimmed);
                    for (const f of files) {
                        if (f.endsWith(".jar")) {
                            cpEntries.push(path.join(trimmed, f));
                        }
                    }
                    cpEntries.push(trimmed);
                } else {
                    cpEntries.push(trimmed);
                    // Also check if directory containing this JAR contains companion JARs (like license jar)
                    const dir = path.dirname(trimmed);
                    const files = fs.readdirSync(dir);
                    for (const f of files) {
                        if (f.endsWith(".jar") && !cpEntries.includes(path.join(dir, f))) {
                            cpEntries.push(path.join(dir, f));
                        }
                    }
                }
            } else {
                cpEntries.push(trimmed);
            }
        }
    }

    /**
     * Run the Java runner with the given action and payload
     * @private
     */
    public static runJava(session: IDB2Session, action: string, payload: any): any {
        const javaExec = JdbcExecutor.findJavaExecutable();
        const classpath = JdbcExecutor.buildClasspath(session);

        const args = [
            "-cp",
            classpath,
            JdbcExecutor.RUNNER_CLASS,
            action,
        ];

        let result: child_process.SpawnSyncReturns<string>;
        try {
            result = child_process.spawnSync(javaExec, args, {
                input: JSON.stringify(payload),
                encoding: "utf-8",
                maxBuffer: JdbcExecutor.MAX_BUFFER,
            });
        } catch (err: any) {
            throw new ImperativeError({
                msg: `Failed to spawn Java runtime: ${err.message || err.toString()}`,
                additionalDetails: "Please verify that Java (JRE or JDK) is installed and available in your PATH or JAVA_HOME.",
            });
        }

        if (result.error) {
            const err: any = result.error;
            if (err.code === "ENOENT") {
                throw new ImperativeError({
                    msg: "Java runtime not found. Java (JRE or JDK) is required when using the JDBC driver pathway.",
                    additionalDetails: "Please ensure Java is installed and in your PATH, or set the JAVA_HOME environment variable.",
                });
            }
            throw new ImperativeError({
                msg: `Failed to execute Java: ${err.message || err.toString()}`,
            });
        }

        const stderr = (result.stderr || "").trim();
        const stdout = (result.stdout || "").trim();

        if (result.status !== 0 || stderr.length > 0) {
            // Check if stderr or stdout contains JSON error from Db2JdbcRunner
            let parsedError: any;
            try {
                if (stderr) {
                    parsedError = JSON.parse(stderr);
                }
            } catch {
                // not json
            }

            if (!parsedError && stdout) {
                try {
                    parsedError = JSON.parse(stdout);
                } catch {
                    // not json
                }
            }

            if (parsedError && parsedError.error) {
                // Process as DB2Error
                DB2Error.process(parsedError);
            }

            if (stderr.includes("ClassNotFoundException: com.ibm.db2.jcc.DB2Driver") ||
                stderr.includes("No suitable driver found for jdbc:db2")) {
                throw new ImperativeError({
                    msg: "IBM Db2 JDBC driver JARs (db2jcc4.jar and db2jcc_license_cisuz.jar) were not found or could not be loaded.",
                    additionalDetails: "Please specify the driver path using the --driver-path option, " +
                        "set 'driverPath' in your Db2 profile, or set the DB2_JDBC_DRIVER_PATH environment variable.",
                });
            }

            throw new ImperativeError({
                msg: `Db2 JDBC Error: ${stderr || stdout || "Execution failed with exit code " + result.status}`,
            });
        }

        try {
            return JSON.parse(stdout);
        } catch (parseErr: any) {
            throw new ImperativeError({
                msg: `Failed to parse response from Db2 JDBC runner: ${parseErr.message}`,
                additionalDetails: `Raw output: ${stdout}`,
            });
        }
    }
}
