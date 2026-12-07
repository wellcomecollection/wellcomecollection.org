import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';

const Tag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${tokens.spacing.xs};
  padding: 3px 9px;
  border-radius: ${tokens.borderRadius.small};
  background: ${tokens.colors.warning.light};
  color: ${tokens.colors.warning.text};
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 600;
`;

const PIE_SIZE = 14;
const PIE_RADIUS = 5.5;
const PIE_CENTRE = PIE_SIZE / 2;

// A circle filled clockwise from the top by the share
const Pie: FunctionComponent<{ share: number }> = ({ share }) => {
  const angle = (Math.min(share, 100) / 100) * 2 * Math.PI;
  const x = PIE_CENTRE + PIE_RADIUS * Math.sin(angle);
  const y = PIE_CENTRE - PIE_RADIUS * Math.cos(angle);

  return (
    <svg
      width={PIE_SIZE}
      height={PIE_SIZE}
      viewBox={`0 0 ${PIE_SIZE} ${PIE_SIZE}`}
      aria-hidden="true"
    >
      <circle
        cx={PIE_CENTRE}
        cy={PIE_CENTRE}
        r={PIE_RADIUS}
        fill={share >= 100 ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {share > 0 && share < 100 && (
        <path
          d={`M${PIE_CENTRE} ${PIE_CENTRE} L${PIE_CENTRE} ${PIE_CENTRE - PIE_RADIUS} A${PIE_RADIUS} ${PIE_RADIUS} 0 ${angle > Math.PI ? 1 : 0} 1 ${x} ${y} Z`}
          fill="currentColor"
        />
      )}
    </svg>
  );
};

type BetaTagProps = {
  share: number;
  /** The phase a phased flag's beta shows, such as "Phase 4" */
  phaseLabel?: string;
};

const BetaTag: FunctionComponent<BetaTagProps> = ({ share, phaseLabel }) => (
  <Tag
    title={`${share}% of visitors who accept analytics cookies see this beta`}
  >
    <Pie share={share} />
    <span>
      In beta: {phaseLabel ? `${phaseLabel}, ` : ''}
      {share}%
    </span>
  </Tag>
);

export default BetaTag;
