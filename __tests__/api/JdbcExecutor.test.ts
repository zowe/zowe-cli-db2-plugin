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
import { ImperativeError } from "@zowe/imperative";
import { JdbcExecutor } from "../../src/api/jdbc/JdbcExecutor";
import { IDB2Session, IDB2Parameter, DB2_PARM_INPUT, DB2_PARM_OUTPUT } from "../../src";

describe("JdbcExecutor", () => {
    const testSession: IDB2Session = {
        hostname: "db2.server.com",
        port: 50000,
        user: "db2user",
        password: "secret",
        database: "TESTDB",
        driverType: "jdbc",
        driverPath: "/path/to/db2jcc4.jar",
    };

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe("executeSQL", () => {
        it("should execute SQL via Java and return rows", () => {
            const expectedRows = [[{ COL1: "VAL1", COL2: 100 }]];
            jest.spyOn(JdbcExecutor, "runJava").mockReturnValue(expectedRows);

            const result = JdbcExecutor.executeSQL(testSession, "SELECT * FROM TEST");
            expect(result).toEqual(expectedRows);
            expect(JdbcExecutor.runJava).toHaveBeenCalledWith(testSession, "execute", {
                hostname: "db2.server.com",
                port: 50000,
                database: "TESTDB",
                user: "db2user",
                password: "secret",
                sslFile: undefined,
                query: "SELECT * FROM TEST",
                parameters: [],
            });
        });

        it("should pass parameters if provided", () => {
            const params: IDB2Parameter[] = [{ ParamType: DB2_PARM_INPUT, Data: "myval" }];
            jest.spyOn(JdbcExecutor, "runJava").mockReturnValue([[{ RESULT: "OK" }]]);

            JdbcExecutor.executeSQL(testSession, "SELECT * FROM TEST WHERE C = ?", params);
            expect(JdbcExecutor.runJava).toHaveBeenCalledWith(testSession, "execute", expect.objectContaining({
                parameters: params,
            }));
        });
    });

    describe("callSP", () => {
        it("should call stored procedure via Java and return response", () => {
            const expectedResponse = {
                success: true,
                results: ["OUT_VAL", [{ COL: "VAL" }]],
            };
            jest.spyOn(JdbcExecutor, "runJava").mockReturnValue(expectedResponse);

            const params: IDB2Parameter[] = [{ ParamType: DB2_PARM_OUTPUT, Data: "placeholder" }];
            const result = JdbcExecutor.callSP(testSession, "DEMO.SP1", params);
            expect(result).toEqual(expectedResponse);
            expect(JdbcExecutor.runJava).toHaveBeenCalledWith(testSession, "call", {
                hostname: "db2.server.com",
                port: 50000,
                database: "TESTDB",
                user: "db2user",
                password: "secret",
                sslFile: undefined,
                routine: "DEMO.SP1",
                parameters: params,
            });
        });
    });

    describe("getTableMeta", () => {
        it("should retrieve column metadata via Java", () => {
            const expectedMeta = [
                {
                    COLUMN_NAME: "COL1",
                    TYPE_NAME: "VARCHAR",
                    DATA_TYPE: 12,
                    COLUMN_SIZE: 50,
                    NULLABLE: 1,
                    ORDINAL_POSITION: 1,
                },
            ];
            jest.spyOn(JdbcExecutor, "runJava").mockReturnValue(expectedMeta);

            const result = JdbcExecutor.getTableMeta(testSession, "SCHEMA1", "TABLE1");
            expect(result).toEqual(expectedMeta);
            expect(JdbcExecutor.runJava).toHaveBeenCalledWith(testSession, "getMeta", {
                hostname: "db2.server.com",
                port: 50000,
                database: "TESTDB",
                user: "db2user",
                password: "secret",
                sslFile: undefined,
                databaseName: "SCHEMA1",
                tableName: "TABLE1",
            });
        });
    });

    describe("getTableRows", () => {
        it("should retrieve rows for table via Java", () => {
            const expectedRows = [{ COL1: "A", COL2: 1 }, { COL1: "B", COL2: 2 }];
            jest.spyOn(JdbcExecutor, "runJava").mockReturnValue(expectedRows);

            const result = JdbcExecutor.getTableRows(testSession, "SCHEMA1", "TABLE1", ["COL1", "COL2"]);
            expect(result).toEqual(expectedRows);
            expect(JdbcExecutor.runJava).toHaveBeenCalledWith(testSession, "rows", {
                hostname: "db2.server.com",
                port: 50000,
                database: "TESTDB",
                user: "db2user",
                password: "secret",
                sslFile: undefined,
                databaseName: "SCHEMA1",
                tableName: "TABLE1",
                columns: ["COL1", "COL2"],
            });
        });
    });

    describe("findJavaExecutable", () => {
        const originalJavaHome = process.env.JAVA_HOME;

        afterEach(() => {
            if (originalJavaHome !== undefined) {
                process.env.JAVA_HOME = originalJavaHome;
            } else {
                delete process.env.JAVA_HOME;
            }
        });

        it("should return java from JAVA_HOME if exists", () => {
            process.env.JAVA_HOME = "/custom/java/home";
            jest.spyOn(fs, "existsSync").mockReturnValue(true);

            const javaExec = JdbcExecutor.findJavaExecutable();
            expect(javaExec).toContain("home");
        });

        it("should return 'java' if JAVA_HOME is not set", () => {
            delete process.env.JAVA_HOME;
            const javaExec = JdbcExecutor.findJavaExecutable();
            expect(javaExec).toBe("java");
        });
    });

    describe("buildClasspath", () => {
        const originalEnv = { ...process.env };

        afterEach(() => {
            process.env = { ...originalEnv };
        });

        it("should include driverPath from session", () => {
            jest.spyOn(fs, "existsSync").mockReturnValue(false);
            const cp = JdbcExecutor.buildClasspath({
                ...testSession,
                driverPath: "/opt/db2/db2jcc4.jar",
            });
            expect(cp).toContain("/opt/db2/db2jcc4.jar");
        });

        it("should include jars from directory in driverPath", () => {
            jest.spyOn(fs, "existsSync").mockImplementation((p) => String(p).includes("/opt/db2"));
            jest.spyOn(fs, "statSync").mockReturnValue({ isDirectory: () => true } as any);
            jest.spyOn(fs, "readdirSync").mockReturnValue(["db2jcc4.jar", "db2jcc_license_cisuz.jar", "readme.txt"] as any);

            const cp = JdbcExecutor.buildClasspath({
                ...testSession,
                driverPath: "/opt/db2",
            });
            expect(cp).toContain("db2jcc4.jar");
            expect(cp).toContain("db2jcc_license_cisuz.jar");
            expect(cp).not.toContain("readme.txt");
        });

        it("should include DB2_JDBC_DRIVER_PATH and DB2_HOME environment variables", () => {
            process.env.DB2_JDBC_DRIVER_PATH = "/env/driver/path";
            process.env.DB2_HOME = "/env/db2/home";
            process.env.CLASSPATH = "/env/custom.jar";

            jest.spyOn(fs, "existsSync").mockReturnValue(false);

            const cp = JdbcExecutor.buildClasspath({ ...testSession, driverPath: undefined });
            expect(cp).toContain("/env/driver/path");
            expect(cp).toContain("/env/custom.jar");
        });
    });

    describe("runJava", () => {
        it("should execute child_process.spawnSync and parse JSON output", () => {
            jest.spyOn(child_process, "spawnSync").mockReturnValue({
                status: 0,
                stdout: JSON.stringify([{ COL1: "VAL" }]),
                stderr: "",
            } as any);

            const result = JdbcExecutor.runJava(testSession, "execute", { query: "SELECT 1" });
            expect(result).toEqual([{ COL1: "VAL" }]);
        });

        it("should throw ImperativeError when java runtime is not found (ENOENT)", () => {
            jest.spyOn(child_process, "spawnSync").mockReturnValue({
                error: { code: "ENOENT" },
                status: null,
                stdout: "",
                stderr: "",
            } as any);

            expect(() => {
                JdbcExecutor.runJava(testSession, "execute", {});
            }).toThrow(ImperativeError);
        });

        it("should throw ImperativeError when missing Db2 JDBC driver class", () => {
            jest.spyOn(child_process, "spawnSync").mockReturnValue({
                status: 1,
                stdout: "",
                stderr: "ClassNotFoundException: com.ibm.db2.jcc.DB2Driver",
            } as any);

            expect(() => {
                JdbcExecutor.runJava(testSession, "execute", {});
            }).toThrow(ImperativeError);
        });

        it("should throw ImperativeError with SQL error details when child process returns JSON error", () => {
            const sqlErrorJson = JSON.stringify({
                error: true,
                driverType: "jdbc",
                message: "Table undefined",
                sqlcode: -204,
                state: "42704",
            });
            jest.spyOn(child_process, "spawnSync").mockReturnValue({
                status: 1,
                stdout: "",
                stderr: sqlErrorJson,
            } as any);

            expect(() => {
                JdbcExecutor.runJava(testSession, "execute", {});
            }).toThrow(ImperativeError);
        });

        it("should throw ImperativeError when stdout is invalid JSON", () => {
            jest.spyOn(child_process, "spawnSync").mockReturnValue({
                status: 0,
                stdout: "Not JSON output",
                stderr: "",
            } as any);

            expect(() => {
                JdbcExecutor.runJava(testSession, "execute", {});
            }).toThrow(ImperativeError);
        });
    });
});
