export interface Product {
  id: string;
  priceId: string;
  name: string;
  description: string;
  mode: 'payment' | 'subscription';
  price: string;
}

export const products: Product[] = [
  {
    id: 'prod_Sp2x0LWuG4ZDBu',
    priceId: 'price_1RtOs2AWz7hVYWOeMc690ySw',
    name: 'VibeAI',
    description: 'Advanced AI-powered relationship analysis and insights',
    mode: 'payment',
    price: 'A$1.00',
  },
];

export const getProductById = (id: string): Product | undefined => {
  return products.find(product => product.id === id);
};

export const getProductByPriceId = (priceId: string): Product | undefined => {
  return products.find(product => product.priceId === priceId);
};