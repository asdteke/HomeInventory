import type { TFunction } from 'i18next';
import { getCategoryPresentation } from '../../utils/categoryDisplay';
import { getRoomPresentation } from '../../utils/roomDisplay';
import books from '../../assets/landing/books.webp';
import bottle from '../../assets/landing/bottle.webp';
import camera from '../../assets/landing/camera.webp';
import drill from '../../assets/landing/drill.webp';
import guitar from '../../assets/landing/guitar.webp';
import headphones from '../../assets/landing/headphones.webp';
import kettle from '../../assets/landing/kettle.webp';
import lamp from '../../assets/landing/lamp.webp';
import mug from '../../assets/landing/mug.webp';
import plant from '../../assets/landing/plant.webp';
import radio from '../../assets/landing/radio.webp';
import suitcase from '../../assets/landing/suitcase.webp';

/** Tanıtım sayfasındaki örnek ev. Gerçek kullanıcı verisi değildir. */
const ITEMS = [
    { id: 'drill', name: 'Cordless drill', photo: drill, room: 'Garage', category: 'Tools', price: 129, bought: -500, warranty: 230, lent: true },
    { id: 'camera', name: 'Camera', photo: camera, room: 'Office', category: 'Electronics', price: 940, bought: -650, warranty: 24 },
    { id: 'plant', name: 'Snake plant', photo: plant, room: 'Living Room', category: 'Other' },
    { id: 'headphones', name: 'Headphones', photo: headphones, room: 'Office', category: 'Electronics', price: 210, bought: -120, warranty: 610 },
    { id: 'kettle', name: 'Kettle', photo: kettle, room: 'Kitchen', category: 'Kitchen', price: 48, bought: -300 },
    { id: 'guitar', name: 'Acoustic guitar', photo: guitar, room: 'Bedroom', category: 'Hobbies', price: 320, bought: -900 },
    { id: 'suitcase', name: 'Suitcase', photo: suitcase, room: 'Storage', category: 'Other', price: 115, bought: -410 },
    { id: 'lamp', name: 'Desk lamp', photo: lamp, room: 'Office', category: 'Furniture', price: 65, bought: -210, warranty: 520 },
    { id: 'radio', name: 'Radio', photo: radio, room: 'Living Room', category: 'Electronics' },
    { id: 'books', name: 'Cookbooks', photo: books, room: 'Kitchen', category: 'Books', quantity: 5 },
    { id: 'mug', name: 'Mug', photo: mug, room: 'Kitchen', category: 'Kitchen', quantity: 6 },
    { id: 'bottle', name: 'Olive oil', photo: bottle, room: 'Kitchen', category: 'Kitchen', quantity: 1, low: true }
];

export interface DemoItem {
    id: string;
    name: string;
    photo: string;
    room: string;
    category: string;
    quantity: number;
    price?: number;
    bought?: Date;
    warranty?: Date;
    lent: boolean;
    low: boolean;
    haystack: string;
}

export const daysFromNow = (days: number) => new Date(Date.now() + days * 864e5);

/** Aksan ve büyük harf farkını yok sayar; "cam" aranınca "Çam" da bulunur. */
export const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();

export function demoItems(t: TFunction, language: string): DemoItem[] {
    return ITEMS.map((item) => {
        const name = t(`landing.demo.${item.id}`, { defaultValue: item.name });
        const room = getRoomPresentation({ id: 0, name: item.room } as any, language).name;
        const category = getCategoryPresentation({ id: 0, name: item.category } as any, language).name;
        return {
            id: item.id,
            name,
            photo: item.photo,
            room,
            category,
            quantity: item.quantity ?? 1,
            price: item.price,
            bought: item.bought === undefined ? undefined : daysFromNow(item.bought),
            warranty: item.warranty === undefined ? undefined : daysFromNow(item.warranty),
            lent: Boolean(item.lent),
            low: Boolean(item.low),
            haystack: fold(`${name} ${room} ${category}`)
        };
    });
}
