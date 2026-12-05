import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <Logo light />
          <p className="muted-light">Спортивные товары для дома и зала. Доставляем по России с 2021 года.</p>
        </div>
        <div>
          <h4>Покупателям</h4>
          <Link to="/info">Доставка и оплата</Link>
          <Link to="/info#bonus">Бонусная программа</Link>
          <Link to="/info#return">Возврат товара</Link>
        </div>
        <div>
          <h4>Каталог</h4>
          <Link to="/catalog/dumbbells">Гантели и гири</Link>
          <Link to="/catalog/cardio">Кардиотренажёры</Link>
          <Link to="/catalog/jump-ropes">Скакалки</Link>
        </div>
        <div>
          <h4>Контакты</h4>
          <span>8 800 555-35-35</span>
          <span>help@sportak.ru</span>
          <span>Ежедневно 9:00–21:00</span>
        </div>
      </div>
      <div className="container footer__bottom">© {new Date().getFullYear()} Sportak. Учебный проект.</div>
    </footer>
  );
}
