const DataTable = ({ columns, rows, emptyMessage = "No records found." }) => {
  return (
    <div className="mm-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead className="bg-slate-50/90 text-left text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 backdrop-blur dark:bg-slate-900/90 dark:text-slate-400">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className="whitespace-nowrap px-5 py-4">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row._id || row.id} className="bg-white/70 dark:bg-transparent">
                {columns.map((column) => (
                  <td key={column.key} className="px-5 py-4 align-middle text-slate-700 dark:text-slate-300">
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td className="px-5 py-10 text-center text-sm font-semibold text-slate-500 dark:text-slate-400" colSpan={columns.length}>
                  {emptyMessage}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataTable;
