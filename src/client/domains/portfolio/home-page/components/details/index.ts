import { check } from '~/client/domains/portfolio/home-page/components/details/check';
import { door } from '~/client/domains/portfolio/home-page/components/details/door';
import { nudge } from '~/client/domains/portfolio/home-page/components/details/nudge';
import { shot } from '~/client/domains/portfolio/home-page/components/details/shot';
import { Detail, DetailKey } from '~/client/domains/portfolio/home-page/components/details/types';

export const details: Record<DetailKey, Detail> = { door, nudge, shot, check };
