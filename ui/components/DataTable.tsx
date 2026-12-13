import { useState, type ReactNode } from "react";

export interface Column<T> {
  key: string;
  label: string;
  value: (row: T) => string | number | null;
  render?: (row: T) => ReactNode;
}

export function DataTable<T>({ rows, columns, rowKey, caption }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; caption: string }) {
  const [sort, setSort] = useState<{ key: string; direction: 1 | -1 } | null>(null);
  const column = columns.find(item => item.key === sort?.key);
  const sorted = column && sort ? [...rows].sort((a, b) => {
    const first = column.value(a), second = column.value(b);
    if (first === null) return second === null ? 0 : 1;
    if (second === null) return -1;
    return sort.direction * (typeof first === "number" && typeof second === "number" ? first - second : String(first).localeCompare(String(second)));
  }) : rows;
  return <div className="table-wrap desktop-table" tabIndex={0} role="region" aria-label={caption}>
    <table><caption className="sr-only">{caption}</caption><thead><tr>{columns.map(col => <th key={col.key} scope="col" aria-sort={sort?.key === col.key ? sort.direction === 1 ? "ascending" : "descending" : "none"}>
      <button type="button" onClick={() => setSort({ key: col.key, direction: sort?.key === col.key && sort.direction === 1 ? -1 : 1 })}>{col.label}<span aria-hidden="true">{sort?.key === col.key ? sort.direction === 1 ? "↑" : "↓" : "↕"}</span></button>
    </th>)}</tr></thead><tbody>{sorted.map(row => <tr key={rowKey(row)}>{columns.map(col => <td key={col.key}>{col.render ? col.render(row) : col.value(row) ?? "—"}</td>)}</tr>)}</tbody></table>
  </div>;
}
