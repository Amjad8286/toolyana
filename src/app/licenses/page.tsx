import type { ReactNode } from 'react';
import PageShell from '@/components/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Open-source licences',
  description:
    'The open-source libraries that run in your browser when you use Toolyana’s tools, with their licences and links to where you can find their source code.',
  path: '/licenses/',
});

interface Library {
  name: string;
  /** Where its source code is. */
  source?: string;
  use: string;
  /** Copyright lines and licence, with links to the full texts in /licenses/. */
  licence: ReactNode;
}

const text = (file: string, label: string) => <a href={`/licenses/${file}`}>{label}</a>;

const IMAGE_LIBRARIES: Library[] = [
  {
    name: 'MozJPEG 3.3.1',
    source: 'https://github.com/mozilla/mozjpeg',
    use: 'Makes smaller JPG files in the image compressor, and smaller pictures in Compress PDF.',
    licence: (
      <>
        This software is based in part on the work of the Independent JPEG Group. MozJPEG builds on
        libjpeg-turbo, under the IJG License, the Modified (3-clause) BSD License and the zlib
        License: {text('mozjpeg.txt', 'licence text')}.
      </>
    ),
  },
  {
    name: 'libwebp',
    source: 'https://chromium.googlesource.com/webm/libwebp',
    use: 'Makes WebP files in browsers that can’t make them themselves.',
    licence: (
      <>
        Copyright (c) 2010, Google Inc. BSD 3-Clause License: {text('libwebp.txt', 'licence text')}.
      </>
    ),
  },
  {
    name: 'libavif 1.0.1 and libaom 3.7.0',
    source: 'https://github.com/AOMediaCodec/libavif',
    use: 'Make AVIF files.',
    licence: (
      <>
        libavif: Copyright 2019 Joe Drago, BSD 2-Clause License, with notices for the parts it
        includes from others: {text('libavif.txt', 'licence text')}. libaom: Copyright (c) 2016,
        Alliance for Open Media, BSD 2-Clause License: {text('libaom.txt', 'licence text')}, and the{' '}
        {text('libaom-patent-license.txt', 'Alliance for Open Media Patent License 1.0')}.
      </>
    ),
  },
  {
    name: 'oxipng 9.1.1',
    source: 'https://github.com/shssoichiro/oxipng',
    use: 'Makes PNG files smaller without changing a pixel, in the image compressor.',
    licence: (
      <>
        Copyright (c) 2016 Joshua Holmer. MIT License: {text('oxipng.txt', 'licence text')}. It is
        built with the Rust libraries bitvec, hashbrown, indexmap, libdeflater (with libdeflate) and
        wyz, which use the MIT License or the {text('Apache-2.0.txt', 'Apache License 2.0')}.
      </>
    ),
  },
  {
    name: 'jSquash',
    source: 'https://github.com/jamsinclair/jSquash',
    use: 'Runs MozJPEG, libwebp, libavif and oxipng in the browser. Its code comes from Google’s Squoosh app.',
    licence: <>Copyright 2023 jamsinclair. {text('Apache-2.0.txt', 'Apache License 2.0')}.</>,
  },
  {
    name: 'wasm-feature-detect',
    source: 'https://github.com/GoogleChromeLabs/wasm-feature-detect',
    use: 'Checks whether the browser can run the faster build of the WebP encoder.',
    licence: <>Copyright 2017 Google Inc. {text('Apache-2.0.txt', 'Apache License 2.0')}.</>,
  },
  {
    name: 'gifenc',
    source: 'https://github.com/mattdesl/gifenc',
    use: 'Makes GIF files.',
    licence: (
      <>Copyright (c) 2017 Matt DesLauriers. MIT License: {text('gifenc.txt', 'licence text')}.</>
    ),
  },
];

const PDF_LIBRARIES: Library[] = [
  {
    name: 'pdf-lib',
    source: 'https://github.com/cantoo-scribe/pdf-lib',
    use: 'Reads PDFs and makes the new ones. This is the edition that Cantoo looks after.',
    licence: (
      <>
        Copyright (c) 2019 Andrew Dillon. MIT License, like the libraries inside it (standard font
        metrics, UPNG, culori, fflate, node-html-better-parser and html-entities):{' '}
        {text('pdf-lib.txt', 'licence texts')}.
      </>
    ),
  },
  {
    name: 'PDF.js',
    source: 'https://github.com/mozilla/pdf.js',
    use: 'Draws the pages of a PDF as pictures, and reads pictures made for printing so that they can be compressed.',
    licence: <>Copyright Mozilla Foundation. {text('Apache-2.0.txt', 'Apache License 2.0')}.</>,
  },
  {
    name: 'Parts of PDF.js',
    use: 'core-js, which lets it run in older browsers. Decoders for pictures inside PDFs, fonts, character maps and a colour profile, which load only when a PDF needs them.',
    licence: (
      <>
        core-js and qcms: MIT License. The JBIG2 decoder and the Foxit fonts, from PDFium, and
        Adobe’s character maps: BSD 3-Clause License. OpenJPEG: BSD 2-Clause License. The colour
        profile: CC0. All are in one file: {text('pdfjs-parts.txt', 'licence texts')}.
      </>
    ),
  },
];

const CODE_LIBRARIES: Library[] = [
  {
    name: 'bwip-js 4.11.4',
    source: 'https://github.com/metafloor/bwip-js',
    use: 'Works out the squares of QR codes and the bars of barcodes.',
    licence: (
      <>
        Copyright (c) 2011-2026 Mark Warren. It is made from Barcode Writer in Pure PostScript,
        Copyright (c) 2004-2024 Terry Burton. MIT License: {text('bwip-js.txt', 'licence text')}.
      </>
    ),
  },
  {
    name: 'Roboto',
    source: 'https://github.com/googlefonts/roboto-2',
    use: 'Gives the digits and letters under barcodes their shapes.',
    licence: <>Copyright 2011 Google Inc. {text('Apache-2.0.txt', 'Apache License 2.0')}.</>,
  },
];

const TOKEN_LIBRARIES: Library[] = [
  {
    name: 'gpt-tokenizer 4.1.2',
    source: 'https://github.com/niieani/gpt-tokenizer',
    use: 'Counts tokens in the LLM cost calculator. It is made from OpenAI’s tiktoken, whose o200k_base list of tokens it uses.',
    licence: (
      <>
        Copyright (c) 2023-2024 Bazyli Brzoska. tiktoken: Copyright (c) 2022 OpenAI, Shantanu Jain.
        MIT License: {text('gpt-tokenizer.txt', 'licence texts')}.
      </>
    ),
  },
];

const SHARED_LIBRARIES: Library[] = [
  {
    name: 'client-zip',
    source: 'https://github.com/Touffy/client-zip',
    use: 'Puts your results into one ZIP file for download.',
    licence: (
      <>Copyright 2020 David Junger. MIT License: {text('client-zip.txt', 'licence text')}.</>
    ),
  },
];

function Libraries({ list }: { list: Library[] }) {
  return (
    <ul>
      {list.map(({ name, source, use, licence }) => (
        <li key={name}>
          {source ? <a href={source}>{name}</a> : name}. {use} {licence}
        </li>
      ))}
    </ul>
  );
}

export default function LicensesPage() {
  return (
    <PageShell title="Open-source licences" updated="26 December 2026">
      <p>
        The image, PDF, QR code and barcode tools, and the LLM cost calculator’s token counter, are
        built with the open-source libraries below. Like the rest of each tool, they run in your
        browser and are served from this site. Thank you to everyone who makes them.
      </p>

      <h2>HEIC photos: heic-to, libheif and libde265</h2>
      <p>
        Browsers that can’t open HEIC photos themselves use{' '}
        <a href="https://github.com/hoppergee/heic-to">heic-to</a> 1.6.7, by Hopper Gee. It is built
        on <a href="https://github.com/strukturag/libheif">libheif</a> 1.23.7 and{' '}
        <a href="https://github.com/strukturag/libde265">libde265</a>, by struktur AG.
      </p>
      <p>
        These libraries are free software under the GNU Lesser General Public License, version 3 or
        later. They come with no warranty. They are kept in their own file, which loads only when a
        HEIC photo needs it, and their source code is at the links above. Read the{' '}
        {text('LGPL-3.0.txt', 'GNU Lesser General Public License 3.0')} and the{' '}
        {text('GPL-3.0.txt', 'GNU General Public License 3.0')} it adds to.
      </p>

      <h2>Other libraries in the image tools</h2>
      <Libraries list={IMAGE_LIBRARIES} />

      <h2>PDF tools</h2>
      <Libraries list={PDF_LIBRARIES} />

      <h2>QR codes and barcodes</h2>
      <Libraries list={CODE_LIBRARIES} />

      <h2>LLM cost calculator</h2>
      <Libraries list={TOKEN_LIBRARIES} />

      <h2>Image, PDF and barcode tools</h2>
      <Libraries list={SHARED_LIBRARIES} />
    </PageShell>
  );
}
