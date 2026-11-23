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

import { DB2Error } from "../../src";
import { ImperativeError } from "@zowe/imperative";
import * as C from "../Db2TestConstants";

describe("DB2Error", () => {
    describe("process", () => {
        it("should throw an error", () => {
            let error;
            try {
                DB2Error.process(C.ERROR);
            }
            catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error).toBeInstanceOf(ImperativeError);
            expect(error.toString()).toMatchSnapshot();
        });

        it("should format JDBC driver errors with DB2 JDBC Driver Error prefix", () => {
            let error: any;
            const jdbcError = {
                error: true,
                driverType: "jdbc",
                message: "[jcc] Table SCHEMA.TABLE undefined",
                sqlcode: -204,
                state: "42704",
            };
            try {
                DB2Error.process(jdbcError);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error).toBeInstanceOf(ImperativeError);
            expect(error.message).toContain("DB2 JDBC Driver Error");
            expect(error.additionalDetails).toContain("-204");
            expect(error.additionalDetails).toContain("42704");
        });
    });
});
