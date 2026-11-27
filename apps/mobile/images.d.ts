// Metro résout une image importée en référence d'asset (densités @2x/@3x incluses).
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';

  const source: ImageSourcePropType;
  export default source;
}
