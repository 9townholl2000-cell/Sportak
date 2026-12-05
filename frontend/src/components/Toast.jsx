import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function Toast() {
  const { toast } = useCart();
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <CheckCircle2 size={20} />
      <div><b>Добавлено в корзину</b><span>{toast}</span></div>
      <Link to="/cart">Перейти</Link>
    </div>
  );
}
