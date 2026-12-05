import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, SearchX } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import ProductCard from '../components/ProductCard';
import { Breadcrumbs, Empty, SkeletonGrid } from '../components/ui';
import { plural } from '../lib/format';

const SORTS = [
  ['popular', 'Популярные'], ['rating', 'По рейтингу'], ['price_asc', 'Сначала дешевле'],
  ['price_desc', 'Сначала дороже'], ['new', 'Новинки'],
];

export default function Catalog() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();
  const { data: categories } = useFetch('/categories');
  const { data: brands } = useFetch('/brands');

  const query = Object.fromEntries(params.entries());
  const { data, loading } = useFetch('/products', { query: { ...query, category, limit: 12 } });
  const current = categories?.find((c) => c.slug === category);
  const selectedBrands = (params.get('brand') || '').split(',').filter(Boolean);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const toggleBrand = (id) => {
    const set = new Set(selectedBrands);
    set.has(String(id)) ? set.delete(String(id)) : set.add(String(id));
    update({ brand: [...set].join(',') });
  };

  const title = params.get('q') ? `Поиск: «${params.get('q')}»` : current?.name || (params.get('sale') ? 'Скидки' : 'Каталог');

  return (
    <div className="container page">
      <Breadcrumbs items={[{ label: 'Каталог', to: category ? '/catalog' : undefined }, ...(current ? [{ label: current.name }] : [])]} />
      <div className="page-head">
        <h1>{title}</h1>
        {data && <span className="muted">{data.total} {plural(data.total, ['товар', 'товара', 'товаров'])}</span>}
      </div>

      <div className="catalog">
        <aside className="filters">
          <div className="filters__title"><SlidersHorizontal size={18} /> Фильтры</div>
          <div className="filter">
            <h4>Цена, ₽</h4>
            <div className="range">
              <input type="number" placeholder="от" defaultValue={params.get('min') || ''} onBlur={(e) => update({ min: e.target.value })} />
              <input type="number" placeholder="до" defaultValue={params.get('max') || ''} onBlur={(e) => update({ max: e.target.value })} />
            </div>
          </div>
          <div className="filter">
            <h4>Бренд</h4>
            {brands?.map((b) => (
              <label key={b.id} className="check">
                <input type="checkbox" checked={selectedBrands.includes(String(b.id))} onChange={() => toggleBrand(b.id)} />
                {b.name}
              </label>
            ))}
          </div>
          <div className="filter">
            <label className="check"><input type="checkbox" checked={params.get('sale') === '1'} onChange={(e) => update({ sale: e.target.checked ? '1' : '' })} /> Со скидкой</label>
            <label className="check"><input type="checkbox" checked={params.get('isNew') === '1'} onChange={(e) => update({ isNew: e.target.checked ? '1' : '' })} /> Новинки</label>
            <label className="check"><input type="checkbox" checked={params.get('hit') === '1'} onChange={(e) => update({ hit: e.target.checked ? '1' : '' })} /> Хиты продаж</label>
          </div>
          {params.toString() && <button className="btn btn--outline btn--block" onClick={() => setParams({})}>Сбросить</button>}
        </aside>

        <div>
          <div className="toolbar">
            <div className="chips">
              {SORTS.map(([v, l]) => (
                <button key={v} className={'chip' + ((params.get('sort') || 'popular') === v ? ' is-active' : '')} onClick={() => update({ sort: v })}>{l}</button>
              ))}
            </div>
          </div>
          {loading ? <SkeletonGrid count={6} /> : data?.items.length ? (
            <>
              <div className="grid grid--3">{data.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
              {data.pages > 1 && (
                <div className="pager">
                  {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={'chip' + (data.page === n ? ' is-active' : '')} onClick={() => { update({ page: String(n) }); window.scrollTo(0, 0); }}>{n}</button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <Empty icon={SearchX} title="Ничего не нашлось" text="Попробуйте изменить фильтры или поисковый запрос" />
          )}
        </div>
      </div>
    </div>
  );
}
