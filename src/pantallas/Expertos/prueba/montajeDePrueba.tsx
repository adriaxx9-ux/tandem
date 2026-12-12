/**
 * Página de prueba SOLO DE DESARROLLO: monta Expertos y Perfil sin pasar por el armazón, mientras
 * la pestaña Expertos no esté montada (lo hará el director de proyecto), y la foto del plato con el
 * catálogo real (sin guardar nada: enseña lo que entregaría al registro). La usa
 * e2e/expertos.spec.ts. Vite la sirve en `npm run dev` en /src/pantallas/Expertos/prueba/prueba.html;
 * `npm run build` no la incluye (solo compila index.html) y aquí no se registra el service worker.
 */
import { StrictMode, useEffect, useState } from 'react';
import type { CatalogoDeAlimentos } from '../../../datos/alimentos/base';
import type { AlimentoComido } from '../../../datos/registro/esquemas';
import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '../../../styles/tokens.css';
import '../../../styles/base.css';
import { leerPerfil } from '../../../datos/bd';
import type { Perfil } from '../../../datos/perfil';
import { Chip } from '../../../ui/Chip';
import { iniciarMovimiento, useMovimiento } from '../../../ui/movimiento';
import { iniciarSonido } from '../../../ui/sonido';
import { iniciarTema } from '../../../ui/tema';
import { FotoDelPlato } from '../../FotoDelPlato/FotoDelPlato';
import { PantallaPerfil } from '../../Perfil/PantallaPerfil';
import { PantallaExpertos } from '../PantallaExpertos';
import './prueba.css';

type Vista = 'expertos' | 'perfil' | 'foto';

function VistaDeFoto({ alergias }: { alergias: readonly string[] }) {
  const [catalogo, setCatalogo] = useState<CatalogoDeAlimentos | null>(null);
  const [abierta, setAbierta] = useState(false);
  const [entregado, setEntregado] = useState<AlimentoComido[] | null>(null);
  useEffect(() => {
    void import('../../../datos/alimentos/base').then((m) => m.cargarCatalogo()).then(setCatalogo);
  }, []);
  if (catalogo === null) return null;
  return (
    <div className="prueba__foto">
      <Chip onClick={() => setAbierta(true)}>Abrir foto del plato</Chip>
      {entregado !== null && <pre data-prueba="foto-entregada">{JSON.stringify(entregado, null, 2)}</pre>}
      <FotoDelPlato abierta={abierta} catalogo={catalogo} alergias={alergias} alConfirmar={setEntregado} alCerrar={() => setAbierta(false)} />
    </div>
  );
}

function PaginaDePrueba() {
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined);
  const [vista, setVista] = useState<Vista>('expertos');
  const mov = useMovimiento();

  useEffect(() => {
    void leerPerfil().then(setPerfil);
  }, []);

  if (perfil === undefined) return null;
  if (perfil === null) return <p className="prueba__nota">Sin perfil guardado.</p>;

  return (
    // Como en App.tsx: los componentes `m` de motion necesitan este proveedor para animarse.
    <LazyMotion features={domMax} strict>
    <MotionConfig reducedMotion={mov.configMotion}>
    <div className="prueba">
      <nav className="prueba__nav" aria-label="Página de prueba">
        <Chip variante="seleccion" seleccionado={vista === 'expertos'} onClick={() => setVista('expertos')}>
          Expertos
        </Chip>
        <Chip variante="seleccion" seleccionado={vista === 'perfil'} onClick={() => setVista('perfil')}>
          Perfil
        </Chip>
        <Chip variante="seleccion" seleccionado={vista === 'foto'} onClick={() => setVista('foto')}>
          Foto
        </Chip>
      </nav>
      <main className="prueba__contenido">
        {vista === 'foto' ? (
          <VistaDeFoto alergias={perfil.comida.alergias} />
        ) : vista === 'expertos' ? (
          <PantallaExpertos perfil={perfil} alAnadirClave={() => setVista('perfil')} alCambiarPerfil={setPerfil} />
        ) : (
          <PantallaPerfil
            perfil={perfil}
            alVolver={() => setVista('expertos')}
            alAbrirMuestra={() => undefined}
            alRepetirCuestionario={() => undefined}
            alRestaurar={() => window.location.reload()}
          />
        )}
      </main>
    </div>
    </MotionConfig>
    </LazyMotion>
  );
}

if (!import.meta.env.DEV) throw new Error('Página solo para desarrollo');

iniciarTema();
iniciarMovimiento();
iniciarSonido();

const raiz = document.getElementById('raiz');
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <PaginaDePrueba />
    </StrictMode>,
  );
}
