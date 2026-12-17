/** What the buyer's order page shows for a status. Pure, so it is unit-tested (#94). */
export interface OrderView { title: string; hint: string; showPay: boolean; pollMs: number | null }

export function orderView(status: string, justPaid: boolean): OrderView {
  switch (status) {
    case 'new':
      return { title: 'Заказ отправлен продавцу', hint: 'Продавец получил его в Telegram и скоро свяжется с вами по телефону. Оплата откроется здесь, когда он подтвердит заказ.', showPay: false, pollMs: 10_000 };
    case 'accepted':
      // Stripe sends the buyer back before its webhook marks the order paid: never offer to pay twice.
      return justPaid
        ? { title: 'Проверяем оплату…', hint: 'Обычно это занимает несколько секунд. Повторно платить не нужно.', showPay: false, pollMs: 2_500 }
        : { title: 'Продавец принял заказ', hint: 'Можно оплатить картой сейчас или договориться об оплате с продавцом.', showPay: true, pollMs: 15_000 };
    case 'paid':
      return { title: 'Заказ оплачен', hint: 'Спасибо! Продавец получил уведомление об оплате и свяжется с вами по телефону, чтобы договориться о доставке.', showPay: false, pollMs: null };
    case 'cancelled':
      return { title: 'Заказ отменён', hint: 'Продавец отменил заказ. Если вы уже заплатили, продавец вернёт деньги. Посмотрите другие товары на витрине.', showPay: false, pollMs: null };
    case 'declined':
      return { title: 'Продавец отклонил заказ', hint: 'Возможно, товар закончился. Посмотрите другие товары на витрине.', showPay: false, pollMs: null };
    default:
      return { title: '', hint: '', showPay: false, pollMs: null };
  }
}
