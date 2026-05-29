import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "ru";

const dict = {
  en: {
    appName: "Spicy Serendib Bites",
    tagline: "Authentic flavors • Sri Lankan, Thai & beyond",
    login: "Sign in",
    username: "Username",
    password: "Password",
    invalid: "Invalid credentials",
    logout: "Logout",
    pos: "POS",
    admin: "Admin",
    orders: "Orders",
    menu: "Menu",
    stats: "Statistics",
    reservations: "Reservations",
    cart: "Cart",
    empty: "Cart is empty",
    qty: "Qty",
    total: "Total",
    subtotal: "Subtotal",
    placeOrder: "Place order",
    clear: "Clear",
    addToCart: "Add",
    selectVariant: "Select variant",
    cancel: "Cancel",
    confirm: "Confirm",
    printBill: "Print bill",
    printKOT: "Print kitchen ticket",
    newOrder: "New order",
    orderNo: "Order #",
    cashier: "Cashier",
    time: "Time",
    item: "Item",
    price: "Price",
    addItem: "Add item",
    edit: "Edit",
    delete: "Delete",
    save: "Save",
    name: "Name",
    nameRu: "Name (RU)",
    nameEn: "Name (EN)",
    basePrice: "Base price",
    category: "Category",
    active: "Active",
    variants: "Variants",
    addVariant: "Add variant",
    today: "Today",
    week: "This week",
    month: "This month",
    allTime: "All time",
    revenue: "Revenue",
    orderCount: "Orders",
    avgOrder: "Avg order",
    topItems: "Top items",
    recentOrders: "Recent orders",
    welcome: "Welcome back",
    welcomeSub: "Sign in to continue to the POS.",
    categories: {
      thai: "Thai",
      srilankan: "Sri Lankan / Indian",
      chinese: "Chinese",
      western: "Western",
      belarusian: "Belarusian",
      desserts: "Desserts",
      drinks: "Drinks",
    },
    kot: "KITCHEN ORDER TICKET",
    bill: "BILL",
    thankYou: "Thank you! See you again.",
    address: "Gomel, Belarus",
    noOrders: "No orders yet",
    confirmDelete: "Delete this item?",
  },
  ru: {
    appName: "Spicy Serendib Bites",
    tagline: "Подлинные вкусы • Шри-Ланка, Таиланд и не только",
    login: "Войти",
    username: "Логин",
    password: "Пароль",
    invalid: "Неверные данные",
    logout: "Выйти",
    pos: "Касса",
    admin: "Админ",
    orders: "Заказы",
    menu: "Меню",
    stats: "Статистика",
    reservations: "Бронирования",
    cart: "Корзина",
    empty: "Корзина пуста",
    qty: "Кол-во",
    total: "Итого",
    subtotal: "Подытог",
    placeOrder: "Оформить",
    clear: "Очистить",
    addToCart: "Добавить",
    selectVariant: "Выберите вариант",
    cancel: "Отмена",
    confirm: "Подтвердить",
    printBill: "Печать чека",
    printKOT: "Печать на кухню",
    newOrder: "Новый заказ",
    orderNo: "Заказ №",
    cashier: "Кассир",
    time: "Время",
    item: "Позиция",
    price: "Цена",
    addItem: "Добавить позицию",
    edit: "Изменить",
    delete: "Удалить",
    save: "Сохранить",
    name: "Название",
    nameRu: "Название (RU)",
    nameEn: "Название (EN)",
    basePrice: "Базовая цена",
    category: "Категория",
    active: "Активно",
    variants: "Варианты",
    addVariant: "Добавить вариант",
    today: "Сегодня",
    week: "Эта неделя",
    month: "Этот месяц",
    allTime: "Всё время",
    revenue: "Выручка",
    orderCount: "Заказы",
    avgOrder: "Средний чек",
    topItems: "Топ позиций",
    recentOrders: "Последние заказы",
    welcome: "С возвращением",
    welcomeSub: "Войдите, чтобы продолжить.",
    categories: {
      thai: "Тайская",
      srilankan: "Шри-Ланка / Индия",
      chinese: "Китайская",
      western: "Европейская",
      belarusian: "Белорусская",
      desserts: "Десерты",
      drinks: "Напитки",
    },
    kot: "ЗАКАЗ НА КУХНЮ",
    bill: "ЧЕК",
    thankYou: "Спасибо! Ждём вас снова.",
    address: "Гомель, Беларусь",
    noOrders: "Заказов пока нет",
    confirmDelete: "Удалить позицию?",
  },
} as const;

type Dict = (typeof dict)["en"];

const I18nCtx = createContext<{
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}>({ lang: "en", setLang: () => {}, t: dict.en as Dict });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const stored = typeof window !== "undefined" ? (localStorage.getItem("ssb_lang") as Lang | null) : null;
    if (stored === "en" || stored === "ru") setLangState(stored);
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem("ssb_lang", l);
  };

  return <I18nCtx.Provider value={{ lang, setLang, t: dict[lang] as Dict }}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);

export const formatBYN = (n: number) => `${n.toFixed(2)} BYN`;