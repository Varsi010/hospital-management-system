'use strict';

/**
 * Applies sorting + pagination to a knex query and returns { rows, meta }.
 * `sortMap` maps public sort keys to SQL columns (whitelist => no injection).
 */
async function paginate(query, opts, sortMap, defaultSort) {
  const page = Number(opts.page) || 1;
  const pageSize = Number(opts.pageSize) || 20;

  const countRow = await query.clone().clearSelect().clearOrder().count({ total: '*' }).first();
  const total = Number((countRow && countRow.total) || 0);

  const useRequested = opts.sortBy && Object.prototype.hasOwnProperty.call(sortMap, opts.sortBy);
  const sortKey = useRequested ? opts.sortBy : defaultSort.by;
  const sortDir = useRequested ? (opts.sortDir === 'asc' ? 'asc' : 'desc') : defaultSort.dir || 'desc';

  const rows = await query
    .clone()
    .orderBy(sortMap[sortKey], sortDir)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return {
    rows,
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

/** Builds a LIKE pattern with wildcard characters escaped. */
function like(value) {
  return `%${String(value).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

module.exports = { paginate, like };
