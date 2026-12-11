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

import { IDB2Session } from "../rest/session/doc/IDB2Session";
import { ConnectionString } from "./ConnectionString";
import { DB2Error } from "./DB2Error";
import { DB2_PARM_INPUT, IDB2Parameter } from "./doc/IDB2Parameter";
import { SessionValidator } from "./SessionValidator";
import { DB2Constants } from "./DB2Constants";
import { JdbcExecutor } from "./jdbc/JdbcExecutor";

/**
 * Class to handle execution of SQL statements
 * @export
 * @class ExecuteSQL
 */
export class ExecuteSQL {

    /**
     * DB2 session parameters
     * @type {IDB2Session}
     * @private
     */
    private readonly mSession: IDB2Session;

    /**
     * Connection to a DB2 region
     * @type {any}
     * @memberof ExecuteSQL
     * @private
     */
    private mConnection: any;

    /**
     * The connection string to use with ODBC driver
     * @type {string}
     * @memberof ExecuteSQL
     * @private
     */
    private readonly mConnectionString: string;

    /**
     * Constructor
     * @param {IDB2Session} session DB2 session parameters
     */
    constructor(session: IDB2Session) {
        SessionValidator.validate(session);
        this.mSession = session;
        this.mConnectionString = ConnectionString.buildFromSession(session);
    }

    /**
     * Execute a SQL statement
     * @param {string} sql Statement to execute
     * @param {IDB2Parameter[]} parameters Array of DB2 parameters to bind to the SQL statement
     * @returns {IterableIterator<any>}
     * @static
     * @memberof ExecuteSQL
     */
    public *execute(sql: string, parameters?: IDB2Parameter[]): IterableIterator<any> {
        if (this.mSession.driverType?.toLowerCase() === "jdbc") {
            const results = JdbcExecutor.executeSQL(this.mSession, sql, parameters);
            for (const result of results) {
                yield result;
            }
            return;
        }

        const options = {
            fetchMode: DB2Constants.FETCH_MODE_OBJECT,
        };
        let result;
        const newParameters: any[] = [];
        try {
            const ibmdb = require("ibm_db");
            this.mConnection = ibmdb.openSync(this.mConnectionString, options);
            if (parameters != null) {
                for (const parameter of parameters) {
                    if (parameter.ParamType == undefined) { parameter.ParamType = DB2_PARM_INPUT; }
                    newParameters.push(parameter);
                }
            }
            result = this.mConnection.queryResultSync(sql, newParameters);
            if (result instanceof Error) {
                throw result;
            }
            Array.isArray(result) ? yield result[0].fetchAllSync(): yield result.fetchAllSync();
            while (Array.isArray(result) ? result[0].moreResultsSync(): result.moreResultsSync()) {
                Array.isArray(result) ? yield result[0].fetchAllSync(): yield result.fetchAllSync();
            }
            this.mConnection.closeSync();
        }
        catch (err) {
            DB2Error.process(err);
        }
    }
}
