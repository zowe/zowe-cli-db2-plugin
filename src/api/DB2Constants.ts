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

let fetchArray: any = 3;
let fetchObject: any = 4;
try {
    const ibmdb = require("ibm_db");
    if (ibmdb.FETCH_ARRAY !== undefined) {
        fetchArray = ibmdb.FETCH_ARRAY;
    }
    if (ibmdb.FETCH_OBJECT !== undefined) {
        fetchObject = ibmdb.FETCH_OBJECT;
    }
} catch {
    // ibm_db is optional when using JDBC driver
}

/**
 * Class to contain DB2 related constants
 * @export
 * @class DB2Constants
 */
export class DB2Constants {
    public static readonly FETCH_MODE_ARRAY = fetchArray;
    public static readonly FETCH_MODE_OBJECT = fetchObject;
}
