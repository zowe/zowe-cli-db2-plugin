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

const fs = require("node:fs");
const path = require("node:path");

const build = path.join("node_modules", "ibm_db", "build");
const staging = path.join("node_modules", ".db2-plugin-pack");
const backup = path.join(staging, "build");

if (process.env.npm_lifecycle_event === "prepack") {
    // Only one pack can stage the native build at a time.
    fs.mkdirSync(staging);
    try {
        if (fs.existsSync(build)) {
            fs.renameSync(build, backup);
        }
    } catch (error) {
        fs.rmdirSync(staging);
        throw error;
    }
} else if (process.env.npm_lifecycle_event === "postpack" && fs.existsSync(staging)) {
    if (fs.existsSync(backup)) {
        if (fs.existsSync(build)) {
            throw new Error(`Cannot restore ${backup} because ${build} already exists.`);
        }
        fs.renameSync(backup, build);
    }
    fs.rmdirSync(staging);
}
