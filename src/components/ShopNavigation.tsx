import { shopItem } from '../engine/shop';
import { useGame } from '../store/gameStore';
import { MedalCounter } from './ui';

export function ShopTabs({ active }: { active: 'gacha' | 'shop' }) {
  const go = useGame((s) => s.go);
  return (
    <nav className="shop-switch" aria-label="ガチャ・おみせ">
      <button type="button" aria-current={active === 'gacha' ? 'page' : undefined} onClick={() => go('gacha')}>ガチャ</button>
      <button type="button" aria-current={active === 'shop' ? 'page' : undefined} onClick={() => go('shop')}>おみせ</button>
    </nav>
  );
}

export function ShopMedals({ value }: { value: number }) {
  const go = useGame((s) => s.go);
  const wish = useGame((s) => shopItem(s.save.shop.wish));
  const remaining = wish ? Math.max(0, wish.price - value) : 0;
  return (
    <div className="shop-wallet">
      <button className="shop-wallet-button" type="button" aria-label={`メダル ${value}まい・おみせへ`} onClick={() => go('shop')}>
        <MedalCounter value={value} />
      </button>
      {wish && (
        <button className="wish-chip" type="button" onClick={() => go('shop')} aria-label={`${wish.name}・${remaining ? `あと ${remaining}メダル` : 'メダルが たまったよ'}`}>
          <span>📌 {remaining ? `あと ${remaining}` : 'たまった！'}</span>
          <progress aria-label={wish.name} max={wish.price} value={Math.min(value, wish.price)} />
        </button>
      )}
    </div>
  );
}
