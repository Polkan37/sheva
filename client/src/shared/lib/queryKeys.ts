export const queryKeys = {
  rooms: ['rooms'] as const,

  devices: ['devices'] as const,

  integrations: ['integrations'] as const,

  integrationSettings: ['integrationSettings'] as const,

  power: {
    all: ['power'] as const,
    state: (uid: string) => ['power', uid] as const,
  },
};