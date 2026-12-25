import type { Tool } from '@/data/types';

const meta = {
  slug: 'barcode-generator',
  title: 'Barcode Generator: EAN-13, UPC-A, Code 128, GS1-128',
  h1: 'Barcode Generator',
  description:
    'Make EAN-13, EAN-8, UPC-A, Code 128, ITF-14 and GS1-128 barcodes as PNG or SVG. Works out check digits, sets the size in mm and turns a list into a ZIP.',
  summary: 'EAN, UPC, Code 128, ITF-14 and GS1-128 barcodes, one at a time or from a list.',
  category: 'qr-barcode',
  icon: 'barcode',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'barcode maker',
    'create barcode',
    'free barcode generator',
    'ean 13 generator',
    'upc generator',
    'code 128 generator',
    'gs1 128 barcode',
    'itf 14 barcode',
    'isbn barcode',
    'gtin barcode',
    'check digit calculator',
    'bulk barcode generator',
    'barcode label',
    'barcode svg',
  ],
  intro:
    'Make barcodes for products, cartons and your own stock. The page works out the check digit, follows the sizes of the GS1 standard and saves files that print at their real size. For many barcodes, paste a list and get them all in one ZIP. They are made on your device, and nothing you type is sent anywhere.',
  howTo: [
    'Choose the type: EAN-13 or UPC-A for products in shops, ITF-14 or GS1-128 for cartons, Code 128 for codes of your own.',
    'Type the number. If something is wrong with it, the page says what, and often offers a fix. For many barcodes, choose Many from a list and paste a column from a spreadsheet.',
    'If your label needs a larger or smaller barcode, open Size.',
    'Download a PNG or an SVG. Print it at 100% and scan one before you print them all.',
  ],
  faqs: [
    {
      q: 'Where do I get a number for my product?',
      a: 'From GS1, through its office in your country. This tool draws barcodes and doesn’t issue numbers. A number that you make up can be scanned too, but it may already belong to someone else’s product.',
    },
    {
      q: 'Which type of barcode do I need?',
      a: 'For products in shops, EAN-13, or UPC-A in the US and Canada. EAN-8 is for packs with no room for an EAN-13. For cartons, ITF-14, or GS1-128 when the batch, a date or the weight has to be in the barcode too. For your own stock, assets or tickets, Code 128.',
    },
    {
      q: 'What is the check digit?',
      a: 'The last digit of the number. It is worked out from all the others, so scanners and computers notice when a digit is wrong. Leave it out and the page adds it.',
    },
    {
      q: 'What size should I print it?',
      a: 'The standard size of an EAN-13 is 37.3 × 25.9 mm with its empty edges. GS1 allows 80% to 200% of that. Keep the edges on the left and right empty, and print at 100%, because scaling in a print window or a document can make bars uneven.',
    },
    {
      q: 'Can I make the barcode of a book’s ISBN?',
      a: 'Yes. An ISBN with 13 digits is an EAN-13 number. Choose EAN-13 and type it, with or without its hyphens.',
    },
    {
      q: 'Can I number the products of my own shop myself?',
      a: 'Yes, as long as they stay in your shop. Code 128 takes any text. If your till needs an EAN-13, use numbers that start with 04, or with 4 for a UPC-A: GS1 keeps those for use inside one company. Other companies can use the same ones, so they don’t suit products that others sell.',
    },
    {
      q: 'Will QR codes replace barcodes?',
      a: 'Not soon. The industry wants tills around the world to read QR codes and similar ones too by the end of 2027, but no end is planned for the barcodes of today. Until every till is ready, products that get a QR code need both. The QR Code Generator on this site makes such a code from a product number.',
    },
  ],
} satisfies Tool;

export default meta;
