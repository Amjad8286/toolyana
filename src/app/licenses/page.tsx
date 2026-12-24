import type { ReactNode } from 'react';
import PageShell from '@/components/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Open-source licences',
  description:
    'The open-source libraries that Toolyana’s image tools use in your browser, with their licences and where to find their source code.',
  path: '/licenses/',
});

interface Library {
  name: string;
  source: string;
  use: string;
  /** Copyright lines and licence, with links to the full texts in /licenses/. */
  licence: ReactNode;
}

const text = (file: string, label: string) => <a href={`/licenses/${file}`}>{label}</a>;

const LIBRARIES: Library[] = [
  {
    name: 'MozJPEG 3.3.1',
    source: 'https://github.com/mozilla/mozjpeg',
    use: 'Makes smaller JPG files in the image compressor.',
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
  {
    name: 'client-zip',
    source: 'https://github.com/Touffy/client-zip',
    use: 'Puts your results into one ZIP file for download.',
    licence: (
      <>Copyright 2020 David Junger. MIT License: {text('client-zip.txt', 'licence text')}.</>
    ),
  },
];

export default function LicensesPage() {
  return (
    <PageShell title="Open-source licences" updated="24 December 2026">
      <p>
        The image tools are built with the open-source libraries below. Like the rest of each tool,
        they run in your browser and are served from this site. Thank you to everyone who makes
        them.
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

      <h2>Other libraries</h2>
      <ul>
        {LIBRARIES.map((lib) => (
          <li key={lib.name}>
            <a href={lib.source}>{lib.name}</a>. {lib.use} {lib.licence}
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
