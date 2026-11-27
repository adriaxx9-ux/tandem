import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// El icono ya trae su fondo negro hasta los bordes y el dibujo dentro de la zona
// segura, así que no se añade margen ni fondo blanco.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']], padding: 0 },
    maskable: { sizes: [512], padding: 0, resizeOptions: { background: '#000000' } },
    apple: { sizes: [180], padding: 0, resizeOptions: { background: '#000000' } },
  },
  images: ['public/icono.svg'],
});
