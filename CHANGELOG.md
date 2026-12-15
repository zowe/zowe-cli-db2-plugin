# Changelog

All notable changes to the IBM® Db2® Plug-in for Zowe CLI will be documented in this file.

## Recent Changes

- BugFix: Fixed `ibm_db` native module bundled in tarball, which prevented the correct binary for your platform being extracted at install time. [#277](https://github.com/zowe/zowe-cli-db2-plugin/pull/277)

## `5.0.26`

- BugFix: Updated the `ibm_db` package to support Node 26. [#266](https://github.com/zowe/zowe-cli-db2-plugin/pull/266)

## `5.0.25`

- BugFix: Added a post-install check that fails the plug-in installation with instructions for completing the installation of the bundled `ibm_db` package when npm does not run its install script. [#246](https://github.com/zowe/zowe-cli-db2-plugin/pull/246)
- BugFix: Updated and bundled the `ibm_db` package for technical currency. [#246](https://github.com/zowe/zowe-cli-db2-plugin/pull/246)

## `5.0.24`

- BugFix: Updated the `axios` dependency for technical currency. [#245](https://github.com/zowe/zowe-cli-db2-plugin/pull/245)

## `5.0.23`

- BugFix: Updated the `form-data` dependency for technical currency. [#206](https://github.com/zowe/zowe-cli-db2-plugin/pull/206)
- BugFix: Added proper escaping of single quotes in string values returned by the `export table` command. [#207](https://github.com/zowe/zowe-cli-db2-plugin/pull/207)

## `5.0.22`

- BugFix: Updated the `axios` dependency for technical currency. [#204](https://github.com/zowe/zowe-cli-db2-plugin/pull/204)

## `5.0.21`

- BugFix: Updated the `lodash` dependency for technical currency. [#200](https://github.com/zowe/zowe-cli-db2-plugin/pull/200)

## `5.0.20`

- BugFix: Updated the `axios` and `lodash` dependencies for technical currency. [#197](https://github.com/zowe/zowe-cli-db2-plugin/pull/197)

## `5.0.19`

- BugFix: Updated minimum supported version of Node from 18 to 20. Added Node 24 support. [#190](https://github.com/zowe/zowe-cli-db2-plugin/pull/190)
  - Note: Introduces unavoidable breaking changes to the DB2 plug-in APIs as a result of breaking type changes in the underlying `ibm_db` component.
    - Changed the `DB2Constants` class's `FETCH_MODE_OBJECT` and `FETCH_MODE_ARRAY` types to match those used by `ibm_db`.
    - Defaulted the optional `IDB2Parameter.ParamType` property to `INPUT` if the property is not defined.
    - Changed the `IDB2Column` interface into a type.

## `5.0.18`

- BugFix: Updated the `tar-fs` dependency for technical currency. [#192](https://github.com/zowe/zowe-cli-db2-plugin/pull/192)

## `5.0.17`

- BugFix: Updated the `axios` dependency for technical currency. [#188](https://github.com/zowe/zowe-cli-db2-plugin/pull/188)

## `5.0.16`

- BugFix: Updated the `form-data` dependency for technical currency. [#186](https://github.com/zowe/zowe-cli-db2-plugin/pull/186)

## `5.0.15`

- BugFix: Updated the `ibm_db` dependency to fix an issue with offline installation. [#183](https://github.com/zowe/zowe-cli-db2-plugin/issues/183)

## `5.0.14`

- BugFix: Updated the `tar-fs` dependency for technical currency. [#179](https://github.com/zowe/zowe-cli-db2-plugin/pull/179)

## `5.0.13`

- BugFix: Updated tar-fs transitive dependency to resolve technical debt. [#177](https://github.com/zowe/zowe-cli-db2-plugin/pull/177)

## `5.0.12`

BugFix: Updated axios transitive dependency to resolve technical debt. [#175](https://github.com/zowe/zowe-cli-db2-plugin/pull/175)

## `5.0.11`

- BugFix: Updated axios transitive dependency to resolve technical debt. [#173](https://github.com/zowe/zowe-cli-db2-plugin/pull/173)
- Enhancement: Updated ibm_db dependency to support native installation on M1 Macs. [#173](https://github.com/zowe/zowe-cli-db2-plugin/pull/173)

## `5.0.10`

- BugFix: Updated ibm_db dependency to support Node.js 22 on Windows.

## `5.0.9`

- BugFix: Updated axios transitive dependency to resolve technical debt. [#154](https://github.com/zowe/zowe-cli-db2-plugin/pull/154)

## `5.0.8`

- BugFix: Updated axios transitive dependency to resolve technical debt. [#149](https://github.com/zowe/zowe-cli-db2-plugin/pull/149)

## `5.0.7`

- BugFix: Updated follow-redirects transitive dependency to resolve technical debt. [#147](https://github.com/zowe/zowe-cli-db2-plugin/pull/147)

## `5.0.6`

- BugFix: Updated follow-redirects transitive dependency to resolve technical debt. [#139](https://github.com/zowe/zowe-cli-db2-plugin/pull/139)

## `5.0.5`

- BugFix: Added missing npm-shrinkwrap.

## `5.0.4`

- BugFix: Updated ibm_db dependency to resolve technical debt

## `5.0.3`

- BugFix: Updated ibm_db dependency for better support with Node.js 18

## `5.0.2`

- BugFix: Updated the version of minimatch

## `5.0.1`

- BugFix: Updated ibm_db dependency to be compatible with Node.js 18

## `5.0.0`

- Major: Updated for V2 compatibility. See the prerelease items below for more details.

## `5.0.0-next.202204121850`

- BugFix: Updated ibm_db to allow the plugin to install on M1 Macs.

## `5.0.0-next.202204111359`

- BugFix: Fixed error messages when host, port, user, password, or database are omitted
- BugFix: Fixed daemon mode prompting

## `5.0.0-next.202203241624`

- BugFix: Updated follow-redirects and minimist dependencies to resolve potential vulnerabilities.

## `5.0.0-next.202202071745`

- BugFix: Pruned dev dependencies from npm-shrinkwrap file.

## `5.0.0-next.202201261756`

- BugFix: Included an npm-shrinkwrap file to lock-down all transitive dependencies.

## `5.0.0-next.202109071706`

- Remove @zowe/cli peer dependency to better support NPM v7

## `5.0.0-next.202104141730`

- Publish `@next` tag that is compatible with team config profiles.

## `4.1.6`

- BugFix: Update ibm_db to allow the plugin to install on M1 Macs.

## `4.1.5`

- BugFix: Updated follow-redirects and minimist dependencies to resolve potential vulnerabilities.

## `4.1.4`

- BugFix: Pruned dev dependencies from npm-shrinkwrap file.

## `4.1.3`

- BugFix: Included an npm-shrinkwrap file to lock-down all transitive dependencies.

## `4.1.1`

- Enhancement: Update ibm_db dependency to support Node v16 [#82](https://github.com/zowe/zowe-cli-db2-plugin/issues/82)

## `4.1.0`

- Adds semicolon after each sql statement when exporting a table.
- Enhancement: Added a help example for how to pass output values when calling a Db2 stored procedure.

## `4.0.7`

- BugFix: Added support for Node v14. [#60](https://github.com/zowe/zowe-cli-db2-plugin/pull/60)

## `4.0.6`

- Decrease Imperative load time for plugin

## `4.0.5`

- Tagged 4.X.X as @zowe-v1-lts

## `4.0.4`

- Updated typescript dev dependency to fix building the plugin

## `4.0.3`

- Updated documentation to include Xcode, fix links and branding

## `4.0.2`

- Updated ibm_db dependency to add Node 12 support

## `4.0.1`

- Updated documentation to include:
  - How the plugin works
  - Software requirements
  - How to install and uninstall the plugin
  - How to build from source
  - How to run tests
  - Contribution information
  - Where to find tutorials
  - Link to Imperative CLI Framework documentation

## `4.0.0`

- Change name to @zowe/db2-for-zowe-cli
- Bump imperative and cli peer dependency versions
- Rebrand documentation
