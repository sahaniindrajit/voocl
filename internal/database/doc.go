// Package database opens Voocl's SQLite file and keeps its tables up to date.
//
// The file holds history, usage totals, the dictionary and snippets. The
// packages that own those tables get the open database and write their own
// queries.
package database
