'use client';

import { useEffect, useState } from 'react';
import { LuPlus, LuX } from 'react-icons/lu';
import { calendarRequest, type ExamTerm } from './exam-calendar';
import { resourceColumns, type CatalogResource } from './ExamResourceCatalog';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Table, type TableColumn } from './ui/table';
import styles from './TermWorkspace.module.css';

type Item = CatalogResource & { assigned: boolean; isActive: boolean; waveIds: string[] };

function matches(item: Item, query: string) {
  return (item.code + ' ' + item.name).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'));
}

export default function TermSubjects({ term, onCatalog, onWave }: {
  term: ExamTerm;
  onCatalog: () => void;
  onWave: (id: string) => void;
}) {
  const path = '/api/v1/exam-terms/' + term.id + '/subjects';
  const [items, setItems] = useState<Item[]>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<'add' | Item | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setItems(undefined);
    void calendarRequest<{ items: Item[] }>(path, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setItems(data.items); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [path, version]);

  function open(next: 'add' | Item) {
    setNotice('');
    setError('');
    setSearch('');
    setSelected([]);
    setDialog(next);
  }

  async function save() {
    if (!dialog || pending) return;
    setPending(true);
    setError('');
    try {
      if (dialog === 'add') {
        const { added } = await calendarRequest<{ added: number }>(path, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subjectIds: selected }),
        });
        setNotice('Đã thêm ' + added + ' môn vào kỳ ' + term.code + '.');
        setQuery('');
      } else {
        await calendarRequest(path + '/' + dialog.id, { method: 'DELETE' });
        setNotice('Đã gỡ ' + dialog.code + ' khỏi kỳ ' + term.code + '.');
      }
      setDialog(null);
      setVersion(value => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được danh sách môn.');
    } finally { setPending(false); }
  }

  const assigned = items?.filter(item => item.assigned) ?? [];
  const visible = assigned.filter(item => matches(item, query));
  const available = items?.filter(item => item.isActive && !item.assigned && matches(item, search)) ?? [];
  const columns: TableColumn<Item>[] = [
    ...resourceColumns(false),
    { label: 'Đợt sử dụng', render: item => item.waveIds.length ? (
      <div className={styles.links}>{term.waves.filter(wave => item.waveIds.includes(wave.id)).map(wave =>
        <Button key={wave.id} size="sm" variant="secondary" onClick={() => onWave(wave.id)}>{wave.code}</Button>
      )}</div>
    ) : 'Chưa gán' },
    { label: 'Thao tác', render: item => item.waveIds.length
      ? <span title="Gỡ môn khỏi các đợt trước khi gỡ khỏi kỳ">Đang sử dụng</span>
      : <Button variant="ghost" size="sm" aria-label={'Gỡ ' + item.code} onClick={() => open(item)}>Gỡ khỏi kỳ</Button> },
  ];
  return (
    <section className="exam-catalog" aria-label={'Môn thi kỳ ' + term.code}>
      <header className="exam-catalog-toolbar">
        <h2>{items ? assigned.length + ' môn trong kỳ' : 'Môn trong kỳ'}</h2>
        <div className="exam-catalog-search">
          <Input type="search" aria-label="Tìm môn trong kỳ" placeholder="Tìm theo mã hoặc tên" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <div className="exam-catalog-toolbar-actions">
          <Button variant="outline" onClick={onCatalog}>Danh mục chung</Button>
          <Button disabled={!items} onClick={() => open('add')}><LuPlus />Thêm môn vào kỳ</Button>
        </div>
      </header>
      {notice && <div className="flash success" role="status">{notice}</div>}
      {!items ? error ? <div className="flash error" role="alert">{error} <Button variant="outline" onClick={() => setVersion(version + 1)}>Thử lại</Button></div>
        : <p role="status" className="exam-catalog-state">Đang tải môn trong kỳ…</p>
        : visible.length ? <Table label="Môn trong kỳ" items={visible} columns={columns} />
        : <p className="exam-catalog-state">{assigned.length ? 'Không tìm thấy môn phù hợp.' : 'Kỳ này chưa có môn thi. Thêm môn từ danh mục chung để sử dụng trong các đợt.'}</p>}
      <Dialog open={!!dialog} onOpenChange={value => { if (!value && !pending) { setDialog(null); setError(''); } }}>
        <DialogContent className={styles.subjectDialog}>
          <header>
            <DialogTitle>{dialog === 'add' ? 'Thêm môn vào kỳ ' + term.code : 'Gỡ ' + dialog?.code + ' khỏi kỳ ' + term.code + '?'}</DialogTitle>
            <Button size="icon" variant="ghost" aria-label="Đóng" disabled={pending} onClick={() => { setDialog(null); setError(''); }}><LuX /></Button>
          </header>
          <DialogDescription>{dialog === 'add' ? 'Chọn môn từ danh mục chung. Bạn có thể gán môn vào từng đợt sau.' : 'Môn vẫn được giữ trong danh mục chung và các kỳ khác.'}</DialogDescription>
          {dialog === 'add' && <>
            <Input type="search" placeholder="Tìm theo mã hoặc tên" aria-label="Tìm môn để thêm" value={search} onChange={e => setSearch(e.target.value)} />
            <div className={styles.subjectList}>
              {available.map(item => <label key={item.id}>
                <Checkbox disabled={pending} checked={selected.includes(item.id)} onCheckedChange={checked => setSelected(ids =>
                  checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
                <strong>{item.code}</strong>{item.name !== item.code && <span>{item.name}</span>}
              </label>)}
              {!available.length && <p>{search ? 'Không tìm thấy môn phù hợp.' : 'Không còn môn đang hoạt động để thêm.'}</p>}
            </div>
          </>}
          {error && <div role="alert" className="flash error">{error}</div>}
          <footer>
            <Button variant="outline" disabled={pending} onClick={() => { setDialog(null); setError(''); }}>Hủy</Button>
            <Button variant={dialog === 'add' ? 'default' : 'destructive'} disabled={pending || (dialog === 'add' && !selected.length)} onClick={() => void save()}>
              {pending ? 'Đang lưu…' : dialog === 'add' ? 'Thêm ' + selected.length + ' môn' : 'Gỡ khỏi kỳ'}
            </Button>
          </footer>
        </DialogContent>
      </Dialog>
    </section>
  );
}
