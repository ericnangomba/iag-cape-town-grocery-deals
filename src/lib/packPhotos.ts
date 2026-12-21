import type {Offer} from './household';
const packs = [
 { title:'Tastic Long Grain Parboiled White Rice', size:'2 kg', file:'tastic-long-grain-2kg.jpg', barcode:'6001231000191', credit:'foodless' },
 { title:'Tastic Long Grain Parboiled White Rice', size:'10 kg', file:'tastic-long-grain-10kg.jpg', barcode:'6001231009811', credit:'foodless' },
 { title:'Selati Golden Brown Sugar', size:'2 kg', file:'selati-golden-brown-2kg.jpg', barcode:'6001345200418', credit:'maddoxschmidlkofer' },
 { title:'Jungle Regular Oats', size:'2 kg', file:'jungle-oats-2kg.jpg', barcode:'6001275000072', credit:'kiliweb' },
 { title:'Danone Ultra Mel Vanilla Flavoured Custard', size:'1 kg', file:'ultra-mel-1kg.jpg', barcode:'6009708463616', credit:'foodless' },
 { title:'SPAR Extra Shelf Life Full Cream Milk', size:'2 L', file:'spar-milk-2l.jpg', barcode:'6001008619465', credit:'openfoodfacts-contributors' },
 { title:'Bakers Eet-Sum-Mor Shortbread Biscuits', size:'200 g', file:'eet-sum-mor-200g.jpg', barcode:'6001056201001', credit:'pfall' },
 { title:'Bokomo Weet-Bix Wholegrain Wheat Biscuits', size:'900 g', file:'weet-bix-900g.jpg', barcode:'6001052001049', credit:'municorn-calorie-counter-app' },
 { title:'Kellogg’s Original Corn Flakes', size:'1 kg', file:'kelloggs-1kg.jpg', barcode:'6001306000996', credit:'foodless' },
 { title:'Ellis Brown Creamer', size:'750 g', file:'ellis-brown-750g.jpg', barcode:'6009702443829', credit:'foodless' },
] as const;
export function exactPackPhoto(offer:Pick<Offer,'title'|'size'>) {
 return packs.find(p=>p.title===offer.title&&p.size===offer.size);
}
