import type { Tool } from '@/data/types';

const meta = {
  slug: 'qr-code-generator',
  title: 'QR Code Generator: Free, No Expiry, No Sign-Up',
  h1: 'QR Code Generator',
  description:
    'Make a QR code for a link, Wi-Fi, WhatsApp, contact or UPI payment. Add your colours and logo, and save it as PNG or SVG. It never expires or tracks anyone.',
  summary: 'Codes for links, Wi-Fi, WhatsApp, contacts and UPI, with your colours and logo.',
  category: 'qr-barcode',
  icon: 'qr-code',
  region: 'Global',
  updated: '2026-12-26',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'qr code maker',
    'create qr code',
    'free qr code',
    'wifi qr code',
    'upi qr code',
    'vcard qr code',
    'contact qr code',
    'link to qr code',
    'url to qr code',
    'whatsapp qr code',
    'whatsapp link qr',
    'sms qr code',
    'text message qr code',
    'menu qr code',
    'qr code with logo',
    'qr code svg',
    'gs1 digital link',
  ],
  intro:
    'Make a QR code for a web link, a Wi-Fi network, a WhatsApp chat, a contact, a UPI payment and more. The code holds the content itself and not a link through our site, so it never expires and nobody counts who scans it. It is made on your device, and nothing you type is sent anywhere.',
  howTo: [
    'Choose what the code is for, such as Link or Wi-Fi, and fill in the fields. The code changes as you type.',
    'For your own look, open Colours and logo. The page warns you when colours would make the code hard to scan.',
    'Download a PNG for documents and messages, or an SVG for print. You can also copy the image.',
    'Scan it with your own phone before you print it, and print it at least as wide as the page says.',
  ],
  faqs: [
    {
      q: 'Do these QR codes expire?',
      a: 'No. The code holds your content itself, so there is nothing to run out. A code for a link works for as long as the page it opens. Some generators put their own address in the code instead, and those codes stop when an account or a trial ends.',
    },
    {
      q: 'Can I change where a code leads after printing it?',
      a: 'No, what a printed code holds is fixed. If the address may change one day, use one that you control and can redirect, such as example.com/menu, and send it somewhere else later.',
    },
    {
      q: 'Is what I type sent anywhere?',
      a: 'No. The code is made in your browser. Wi-Fi passwords, UPI IDs, contacts and logos never leave your device, and they are gone when you close the page.',
    },
    {
      q: 'What size should I print it?',
      a: 'At least 2 cm (0.8 in) wide, and wider if it holds a lot: the page gives the size for your code. For a poster, a common rule is a tenth of the distance, so 20 cm for a code that is scanned from 2 metres away. Keep the empty edge around it, because phones need that to find the code.',
    },
    {
      q: 'How do I make a QR code for WhatsApp?',
      a: 'Choose WhatsApp and enter your number with + and its country code, such as +91 98765 43210. You can add a message too. Scanning the code opens a chat with you, with that message typed in, and the person presses Send. Anyone who scans it can see your number.',
    },
    {
      q: 'What is the product code for?',
      a: 'It is a GS1 Digital Link: a web address with the product’s number in it. Phones open it as a page, and newer shop scanners read the number. Shops around the world are getting ready to read such codes, but most tills still need the ordinary barcode, so print both. The product number (GTIN) has to come from GS1. This tool doesn’t issue numbers.',
    },
    {
      q: 'Can I use the codes for my business?',
      a: 'Yes, for anything you like, without a fee or a credit. QR Code is a registered trademark of DENSO WAVE INCORPORATED, which lets everyone use the codes freely.',
    },
  ],
} satisfies Tool;

export default meta;
