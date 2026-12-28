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

import { IImperativeError, ImperativeError, TextUtils } from "@zowe/imperative";

/**
 * Class to handle DB2 ODBC Driver errors
 * @export
 * @class DB2Error
 */
export class DB2Error {

    /**
     * Prettify the error message
     * @param {any} original The original error catched
     */
    public static process(original: any) {
        const isJdbc = original.driverType === "jdbc" || original.driver === "jdbc";
        const driverName = isJdbc ? "JDBC" : "ODBC";
        const errorMsg = original.error || original.message || "";
        const details = {
            Error: (original.message || errorMsg || "").trim(),
            SQLCODE: original.sqlcode,
            SQLSTATE: original.state,
        };
        const error: IImperativeError = {
            msg: `DB2 ${driverName} Driver Error: ${errorMsg}\n`,
            additionalDetails: TextUtils.prettyJson(details, undefined, false),
        };
        throw new ImperativeError(error);
    }
}
