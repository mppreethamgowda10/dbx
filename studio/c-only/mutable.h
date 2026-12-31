#pragma once
#include "dbx.h"
int dbx_index_remove(DbxIndex *index, size_t row);
int dbx_tree_valid(DbxIndex *index, size_t nonnull);
