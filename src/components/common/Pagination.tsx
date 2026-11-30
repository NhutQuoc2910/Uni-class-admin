import type { AdminPage } from '../../services/api'

export function Pagination({ data, onPage }: { data: AdminPage<unknown>; onPage: (page: number) => void }) {
  const pages = Math.ceil(data.totalElements / data.size)
  if (pages <= 1 && data.page === 0) return null
  return (
    <nav className="pagination" aria-label="Phân trang">
      <span>Trang {data.page + 1} / {Math.max(pages, 1)}</span>
      <div className="flex gap-2">
        <button className="button secondary small" type="button" disabled={data.page === 0}
          onClick={() => onPage(data.page - 1)}>Trang trước</button>
        <button className="button secondary small" type="button" disabled={data.page + 1 >= pages}
          onClick={() => onPage(data.page + 1)}>Trang sau</button>
      </div>
    </nav>
  )
}
