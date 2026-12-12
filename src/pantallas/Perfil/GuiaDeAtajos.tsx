import guia from '../../../docs/guia-atajos-salud.md?raw';
import { TextoConFormato } from '../../ui/TextoConFormato';

/**
 * La guía para montar los atajos de Salud, legible dentro de la app. Es el mismo archivo que
 * está en docs/: lo que se corrija allí se ve aquí en la siguiente versión. Se carga aparte
 * (`lazy`) para no pesar en el arranque.
 */
export default function GuiaDeAtajos() {
  return <TextoConFormato texto={guia} />;
}
