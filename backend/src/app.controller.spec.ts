import {
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AppController } from './app.controller';
import { StatsPayloadDTO, StatsResponse } from './dto';

describe('AppController', () => {
  let controller: AppController;
  let mockAppService: any;

  beforeEach(() => {
    mockAppService = {
      retrieveClusters: jest.fn(),
      retrieveStats: jest.fn(),
      retrieveBrokersByCluster: jest.fn(),
      retrieveEntitiesByBroker: jest.fn(),
      retrieveAttributes: jest.fn(),
    };

    controller = new AppController(mockAppService);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should retrieve data observability stats', async () => {
    const payload: StatsPayloadDTO = {
      from: new Date(),
      to: new Date(),
      entityId: '',
      clusterId: 'enakronic',
      brokerId: 'cluster3e-uc3',
    };
    const mockStatsResponse: StatsResponse = {
      latencyDistributionReport: {
        normalResponse: { count: 3, minMs: 40, maxMs: 258 },
        slowerThanUsualResponse: { count: 2, minMs: 259, maxMs: 936 },
        unacceptablySlowResponse: { count: 0, minMs: null, maxMs: null },
      },
    };
    jest
      .spyOn(mockAppService, 'retrieveStats')
      .mockResolvedValue(mockStatsResponse);
    const res = await controller.retrieveStats(payload);
    expect(res).toStrictEqual(mockStatsResponse);
  });

  it('should retrieve clusters', async () => {
    const mockClusters = [
      {
        title:
          'CLUSTER 3A: AGRITECH TRANSFORMATION AND SUSTAINABILITY INITIATIVE',
        value: 'agroapps',
      },
    ];
    jest
      .spyOn(mockAppService, 'retrieveClusters')
      .mockResolvedValue(mockClusters);
    const res = await controller.retrieveClusters();
    expect(res).toStrictEqual(mockClusters);
  });

  it('should retrieve brokers', async () => {
    const mockBrokers = [
      { title: 'uc2', value: 'cluster3e-uc2' },
      { title: 'uc3', value: 'cluster3e-uc3' },
    ];
    jest
      .spyOn(mockAppService, 'retrieveBrokersByCluster')
      .mockResolvedValue(mockBrokers);
    const res = await controller.retrieveBrokersByCluster('enakronic');
    expect(mockAppService.retrieveBrokersByCluster).toHaveBeenCalledWith(
      'enakronic',
    );
    expect(res).toStrictEqual(mockBrokers);
  });

  it('logs the lost rows and returns 500 when the insert fails', async () => {
    mockAppService.insertContextHistory = jest
      .fn()
      .mockRejectedValue(new Error('db down'));
    const logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const body = {
      data: [
        {
          id: 'urn:ngsi-ld:Digester:SERVER1:D1',
          type: 'Digester',
          pH: { type: 'Number', value: 9 },
        },
      ],
    };

    await expect(
      controller.createContextHistory('cluster3e-uc3', body),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(logError).toHaveBeenCalledWith(
      `[cluster3e-uc3] insert failed, 1 row(s) lost (Digester urn:ngsi-ld:Digester:SERVER1:D1): db down, payload: ${JSON.stringify(body)}`,
      expect.any(String),
    );
    logError.mockRestore();
  });

  it('warns and returns 404 for an unknown broker', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await expect(
      controller.createContextHistory('nope', { data: [] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(warn).toHaveBeenCalledWith(
      'unknown broker in notification URL: nope',
    );
    warn.mockRestore();
  });

  it('should retrieve entities', async () => {
    jest
      .spyOn(mockAppService, 'retrieveEntitiesByBroker')
      .mockResolvedValue([]);
    const res = await controller.retrieveEntitiesByBroker('cluster3e-uc3');
    expect(mockAppService.retrieveEntitiesByBroker).toHaveBeenCalledWith(
      'cluster3e-uc3',
    );
    expect(res).toStrictEqual([]);
  });
});
