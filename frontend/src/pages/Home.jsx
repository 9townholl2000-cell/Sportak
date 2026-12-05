import { Link } from 'react-router-dom';
import { ArrowRight, Truck, Gift, RotateCcw, ShieldCheck } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import ProductCard from '../components/ProductCard';
import { SkeletonGrid } from '../components/ui';

const CAT_IMAGES = {
  dumbbells: 'dumbbell-set-20', barbells: 'plates-set-50', 'jump-ropes': 'jumprope-speed', cardio: 'treadmill-t500',
  strength: 'bench-adjust', yoga: 'yoga-mat-pro', combat: 'boxing-gloves-12', accessories: 'bottle-steel',
};

function Section({ title, link, children }) {
  return (
    <section className="section">
      <div className="section__head">
        <h2>{title}</h2>
        {link && <Link to={link} className="link-arrow">Смотреть все <ArrowRight size={16} /></Link>}
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const { data: categories } = useFetch('/categories');
  const hits = useFetch('/products', { query: { hit: 1, limit: 8, sort: 'popular' } });
  const sale = useFetch('/products', { query: { sale: 1, limit: 4, sort: 'price_desc' } });

  return (
    <div className="container page">
      <section className="hero">
        <div className="hero__text">
          <span className="eyebrow">Зимняя распродажа</span>
          <h1>Тренируйся дома&nbsp;— как в&nbsp;зале</h1>
          <p>Гантели, тренажёры и аксессуары с доставкой за 1–3 дня. Скидка до 20% по промокоду <b>WINTER20</b>.</p>
          <div className="hero__actions">
            <Link to="/catalog?sale=1" className="btn btn--accent btn--lg">Смотреть скидки</Link>
            <Link to="/catalog" className="btn btn--ghost-light btn--lg">Весь каталог</Link>
          </div>
        </div>
        <div className="hero__art">
          <img src="/img/p/dumbbell-adjust-24.svg" alt="" />
          <img src="/img/p/kettlebell-16.svg" alt="" />
          <img src="/img/p/jumprope-speed.svg" alt="" />
        </div>
      </section>

      <section className="perks">
        <div><Truck /><b>Доставка от 0 ₽</b><span>Бесплатно от 5 000 ₽</span></div>
        <div><Gift /><b>До 7% бонусами</b><span>1 бонус = 1 рубль</span></div>
        <div><RotateCcw /><b>Возврат 30 дней</b><span>Без лишних вопросов</span></div>
        <div><ShieldCheck /><b>Гарантия до 2 лет</b><span>На тренажёры</span></div>
      </section>

      <Section title="Категории">
        <div className="cats">
          {categories?.map((c) => (
            <Link key={c.slug} to={`/catalog/${c.slug}`} className="cat">
              <img src={`/img/p/${CAT_IMAGES[c.slug]}.svg`} alt="" loading="lazy" />
              <span>{c.name}</span>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="Хиты продаж" link="/catalog?hit=1">
        {hits.loading ? <SkeletonGrid count={4} /> : (
          <div className="grid">{hits.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        )}
      </Section>

      <section className="promo-banner">
        <div>
          <span className="eyebrow">Бонусная программа</span>
          <h2>Возвращаем до 7% бонусами</h2>
          <p>Базовый уровень — 3%, Серебряный от 15 000 ₽ покупок — 5%, Золотой от 50 000 ₽ — 7%. Бонусами можно оплатить до 30% заказа.</p>
          <Link to="/register" className="btn btn--dark">Получить 500 бонусов</Link>
        </div>
        <div className="levels">
          <div className="level level--base"><b>3%</b>Базовый</div>
          <div className="level level--silver"><b>5%</b>Серебряный</div>
          <div className="level level--gold"><b>7%</b>Золотой</div>
        </div>
      </section>

      <Section title="Выгодные предложения" link="/catalog?sale=1">
        {sale.loading ? <SkeletonGrid count={4} /> : (
          <div className="grid">{sale.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        )}
      </Section>
    </div>
  );
}
