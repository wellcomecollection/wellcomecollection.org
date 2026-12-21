import styled from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Divider from '@weco/common/views/components/Divider';
import { designSystemColors } from '@weco/common/views/themes/config';
import {
  hexToRgb,
  HSL,
  RGB,
  rgbToHsl,
} from '@weco/content/utils/convert-colors';

type PaletteColors = Record<string, Record<string, ColorObject>>;

type ColorObject = {
  hex: string;
  rgb: RGB;
  hsl: HSL;
};

const PaletteSection = styled.div`
  display: flex;
  flex-wrap: wrap;
`;

const SectionWrapper = styled.div`
  margin: 1rem 0;
`;

const SectionTitle = styled.h2.attrs({
  className: typography('heading', 'lg', 'strong', 'brand'),
})`
  padding: 2rem 0 0;
`;

const PaletteBlock = styled.div`
  flex-basis: 25%;
  margin-bottom: 15px;
`;

const PaletteName = styled.h3.attrs({
  className: typography('caption', 'md', 'regular'),
})``;

const PaletteColor = styled.div<{ $hasBorder: boolean }>`
  position: relative;
  min-width: 200px;
  margin-right: 15px;

  /* stylelint-disable value-keyword-case */
  border: ${props =>
    `1px solid ${
      props.$hasBorder ? props.theme.color('neutral.40') : 'transparent'
    }`};
  /* stylelint-enable value-keyword-case */

  &::before {
    content: '';
    display: block;
    padding-top: 100%;
  }
`;

const PaletteHex = styled.div.attrs({
  className: typography('caption', 'md', 'regular'),
})``;

const PaletteCode = styled.code.attrs({
  className: typography('caption', 'md', 'regular'),
})``;

const buildPaletteColors = (
  themeColors: Record<string, string>
): PaletteColors =>
  Object.entries(themeColors).reduce<PaletteColors>((acc, [key, hex]) => {
    const dot = key.indexOf('.');
    const scale = dot === -1 ? 'core' : key.slice(0, dot);
    const name = dot === -1 ? key : key.slice(dot + 1);
    const rgb = hexToRgb(hex);

    acc[scale] = { ...acc[scale], [name]: { hex, rgb, hsl: rgbToHsl(rgb) } };
    return acc;
  }, {});

export const Palette = () => {
  const paletteColors = buildPaletteColors(designSystemColors);

  return (
    <>
      {Object.keys(paletteColors).map((category, i) => (
        <SectionWrapper key={category}>
          {i !== 0 && <Divider lineColor="neutral.70" />}
          <SectionTitle>{category}</SectionTitle>
          <PaletteSection>
            {Object.entries(paletteColors[category])
              .sort(([a], [b]) =>
                a.localeCompare(b, undefined, { numeric: true })
              )
              .map(([colorName, colorValues]) => (
                <PaletteBlock key={colorName}>
                  <PaletteName>{colorName}</PaletteName>
                  <PaletteColor
                    $hasBorder={colorName === 'white'}
                    style={{ background: colorValues.hex }}
                  />
                  <PaletteHex>
                    Hex: <PaletteCode>{colorValues.hex}</PaletteCode>
                  </PaletteHex>
                  <PaletteHex>
                    RGB:{' '}
                    <PaletteCode>
                      {colorValues.rgb.r}, {colorValues.rgb.g},{' '}
                      {colorValues.rgb.b}
                    </PaletteCode>
                  </PaletteHex>
                  <PaletteHex>
                    HSL:{' '}
                    <PaletteCode>
                      {colorValues.hsl.h}, {colorValues.hsl.s},{' '}
                      {colorValues.hsl.l}%
                    </PaletteCode>
                  </PaletteHex>
                </PaletteBlock>
              ))}
          </PaletteSection>
        </SectionWrapper>
      ))}
    </>
  );
};
