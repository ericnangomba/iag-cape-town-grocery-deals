import {describe,it,expect} from 'vitest';
import {exactPackPhoto} from './packPhotos';
describe('product photos',()=>{
 it('does not substitute an image for a different size or product variant',()=>{
  const title='Tastic Long Grain Parboiled White Rice';
  expect(exactPackPhoto({title,size:'2 kg'})?.barcode).toBe('6001231000191');
  expect(exactPackPhoto({title,size:'10 kg'})?.barcode).toBe('6001231009811');
  expect(exactPackPhoto({title,size:'5 kg'})).toBeUndefined();
  expect(exactPackPhoto({title:'Selati White Sugar',size:'2 kg'})).toBeUndefined();
 });
});
