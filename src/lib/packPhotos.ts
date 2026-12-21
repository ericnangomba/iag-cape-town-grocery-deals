import type {Offer} from './household';
const packs = [
 { title:'Tastic Long Grain Parboiled White Rice', size:'2 kg', file:'tastic-long-grain-2kg.jpg', barcode:'6001231000191', credit:'foodless' },
 { title:'Tastic Long Grain Parboiled White Rice', size:'10 kg', file:'tastic-long-grain-10kg.jpg', barcode:'6001231009811', credit:'foodless' },
 { title:'Selati Golden Brown Sugar', size:'2 kg', file:'selati-golden-brown-2kg.jpg', barcode:'6001345200418', credit:'maddoxschmidlkofer' },
] as const;
export function exactPackPhoto(offer:Pick<Offer,'title'|'size'>) {
 return packs.find(p=>p.title===offer.title&&p.size===offer.size);
}
