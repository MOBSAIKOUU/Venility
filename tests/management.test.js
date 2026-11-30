import { expect, it } from 'vitest';
import { organizationValues, roomValues, canCreateOrganization } from '../src/shared/validation.js';

it('only lets admins or unassigned officers create organizations', () => {
  expect(canCreateOrganization({ role: 'student', organizationId: null })).toBe(false);
  expect(canCreateOrganization({ role: 'officer', organizationId: 'assigned' })).toBe(false);
  expect(canCreateOrganization({ role: 'officer', organizationId: null })).toBe(true);
  expect(canCreateOrganization({ role: 'admin' })).toBe(true);
});
it('normalizes values without accepting ownership fields from forms', () => {
  expect(organizationValues({ name: ' CSS ', acronym: ' css ', createdBy: 'forged' })).toEqual(
    expect.objectContaining({ name: 'CSS', acronym: 'CSS' }),
  );
  expect(organizationValues({ name: 'CSS', createdBy: 'forged' })).not.toHaveProperty('createdBy');
  expect(
    roomValues({ name: 'Lab', building: 'A', capacity: '40', equipment: 'Projector, Computers' }),
  ).toEqual(expect.objectContaining({ capacity: 40, equipment: ['Projector', 'Computers'] }));
});
