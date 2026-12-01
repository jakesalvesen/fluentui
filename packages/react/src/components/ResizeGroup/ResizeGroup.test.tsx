import * as React from 'react';
import { ResizeGroup } from './ResizeGroup';
import { getNextResizeGroupStateProvider, getMeasurementCache, MeasuredContext } from './ResizeGroup.base';
import { ResizeGroupDirection } from './ResizeGroup.types';
import { act, render } from '@testing-library/react';
import { isConformant } from '../../common/isConformant';
import { getBySelector } from '../../common/testUtilities';
import type { IResizeGroupState } from './ResizeGroup.base';
import type { IResizeGroup, IResizeGroupProps } from './ResizeGroup.types';

interface ITestScalingData {
  scalingIndex: number;
  cacheKey?: string;
}

function onReduceScalingData(data: ITestScalingData): ITestScalingData {
  return {
    scalingIndex: data.scalingIndex - 1,
  };
}

function onGrowScalingData(data: ITestScalingData): ITestScalingData {
  return {
    scalingIndex: data.scalingIndex + 1,
  };
}

function getRequiredResizeGroupProps() {
  return {
    data: {},
    onReduceData: jest.fn(),
    onRenderData: jest.fn(),
  };
}

describe('ResizeGroup', () => {
  it('renders the ResizeGroup correctly', () => {
    const initialData = { content: 5 };
    const renderedDataId = 'onRenderDataId';
    const onRenderData = (data: any) => <div id={renderedDataId}> Rendered data: {data.content}</div>;
    expect(
      render(
        <ResizeGroup
          data={initialData}
          onReduceData={onReduceScalingData}
          onRenderData={onRenderData}
          className={'TestClassName'}
        />,
      ).container.firstChild,
    ).toMatchSnapshot();
  });

  isConformant({
    Component: ResizeGroup,
    displayName: 'ResizeGroup',
    requiredProps: {
      data: { content: 5 },
      onRenderData: () => <div />,
      onReduceData: onReduceScalingData,
    },
  });

  it('renders the result of onRenderData', () => {
    const initialData = { content: 5 };
    const renderedDataId = 'onRenderDataId';
    const onRenderData = (data: any) => <div id={renderedDataId}> Rendered data: {data.content}</div>;

    const { container } = render(
      <ResizeGroup data={initialData} onReduceData={onReduceScalingData} onRenderData={onRenderData} />,
    );

    expect(getBySelector(container, '#' + renderedDataId)).toBeTruthy();
  });

  describe('getNextResizeGroupStateProvider', () => {
    it('does not provide a new state when there is no container width provided or data to measure', () => {
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = {};
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub);

      expect(result).toEqual(undefined);
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('sets the renderedData when the contents fit', () => {
      const dataToMeasure = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('calls onReduceData and sets the next measuredData when contents do not fit', () => {
      const dataToMeasure = { index: 5 };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      resizeGroupProps.onReduceData.mockReturnValue({ index: 4 });
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 10);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 4 },
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('does not call getMeasuredElementBounds when the data has already been cached', () => {
      const dataToMeasure = { index: 5, cacheKey: 'foo' };

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataToMeasure, 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('calls onReduceData multiple times when everything is in the cache', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }, { cacheKey: '3' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 40);
      measurementCache.addMeasurementToCache(dataArray[2], 5);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      let callCount = 0;
      resizeGroupProps.onReduceData = jest.fn(() => {
        callCount++;
        return callCount === 1 ? dataArray[1] : dataArray[2];
      });

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        renderedData: dataArray[2],
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('sets dataToMeasure when the current data is cached but the onReduceData result is not cached', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      resizeGroupProps.onReduceData.mockReturnValueOnce(dataArray[1]);

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: dataArray[1],
        measureContainer: false,
        resizeDirection: 'shrink',
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('renders the last measured data if onReduceData returns undefined', () => {
      const dataToMeasure = { index: 5 };
      const resizeGroupProps = getRequiredResizeGroupProps();

      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      resizeGroupProps.onReduceData.mockReturnValue(undefined);

      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;

      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: undefined,
        renderedData: dataToMeasure,
        measureContainer: false,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('renders the last measured data in the cache if onReduceData returns undefined', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      let callCount = 0;
      resizeGroupProps.onReduceData = jest.fn(() => {
        callCount++;
        return callCount === 1 ? dataArray[1] : undefined;
      });

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: undefined,
        renderedData: dataArray[1],
        measureContainer: false,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('does not crash when the container size is set and there is no dataToMeasure', () => {
      const resizeGroupProps = getRequiredResizeGroupProps();
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, {}, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('makes sure the contents still fit when the container width decreases', () => {
      const initialWidth = 50;
      const reducedWidth = 40;
      const renderedData = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(resizeGroupProps, currentState, getMeasuredElementWidthStub, reducedWidth);

      // Important to note that we do not start scaling from the initial data,
      // we continue from the last rendered data.
      expect(result).toEqual({
        renderedData,
        dataToMeasure: renderedData,
        measureContainer: false,
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('starts from the beginning when the container width increases and there is no onGrowData', () => {
      const initialWidth = 50;
      const increasedWidth = 60;
      const renderedData = { foo: 'bar' };
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), data: { foo: 'initialData' } };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(
        resizeGroupProps,
        currentState,
        getMeasuredElementWidthStub,
        increasedWidth,
      );

      expect(result).toEqual({
        renderedData,
        dataToMeasure: resizeGroupProps.data,
        resizeDirection: 'shrink',
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('renders contents when the resizeDirection is grow, there is no onGrowData, and the contents fit', () => {
      const dataToMeasure = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    // eslint-disable-next-line @fluentui/max-len
    it('sets resize direction to shrink when resizeDirection is grow, contents do not fit, and there is no onGrowData', () => {
      const dataToMeasure = { index: 8 };
      const resizeGroupProps = getRequiredResizeGroupProps();
      resizeGroupProps.onReduceData.mockReturnValue({ index: 7 });
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(100);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 72);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 7 },
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(1);
    });

    it('measures the next state when the resizeDirection is grow and the dataToMeasure fits', () => {
      const dataToMeasure = { index: 1 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue({ index: 2 });
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 2 },
        resizeDirection: 'grow',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(onGrowData).toHaveBeenCalledTimes(1);
    });

    it('renders the last measured contents when onGrowData returns undefined', () => {
      const dataToMeasure = { index: 1 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue(undefined);
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 40);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: undefined,
        renderedData: dataToMeasure,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(onGrowData).toHaveBeenCalledTimes(1);
      expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(0);
    });

    it('calls onGrowData when the container width increases and onGrowData is provided', () => {
      const initialWidth = 50;
      const increasedWidth = 60;
      const renderedData = { index: 3 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue({ index: 4 });
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), data: { foo: 'initialData' }, onGrowData };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(
        resizeGroupProps,
        currentState,
        getMeasuredElementWidthStub,
        increasedWidth,
      );

      expect(result).toEqual({
        renderedData,
        dataToMeasure: { index: 4 },
        resizeDirection: 'grow',
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
      expect(onGrowData).toHaveBeenCalledTimes(1);
    });

    it('does not call getMeasuredElementBounds when data has already been cached in the grow resizeDirection', () => {
      const dataToMeasure = { index: 5, cacheKey: 'foo' };

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataToMeasure, 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const onGrowData = jest.fn();
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('calls onGrowData multiple times when everything is in the cache in the grow resizeDirection', () => {
      const dataArray: ITestScalingData[] = [
        { scalingIndex: 0, cacheKey: '0' },
        { scalingIndex: 1, cacheKey: '1' },
        { scalingIndex: 2, cacheKey: '2' },
        { scalingIndex: 3, cacheKey: '3' },
      ];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 70);
      measurementCache.addMeasurementToCache(dataArray[2], 80);
      measurementCache.addMeasurementToCache(dataArray[3], 150);
      const stateProvider = getNextResizeGroupStateProvider(measurementCache);

      const resizeGroupProps = {
        ...getRequiredResizeGroupProps(),
        onGrowData: (data: ITestScalingData) => dataArray[data.scalingIndex + 1],
        onReduceData: (data: ITestScalingData) => dataArray[data.scalingIndex - 1],
      };

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = stateProvider.getNextState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        measureContainer: false,
        renderedData: dataArray[2],
        dataToMeasure: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it(`sets dataToMeasure when the current data is in the cache but the onGrowData result is not in the cache
      in the grow resizeDirection`, () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '6' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const onGrowData = jest.fn();
      onGrowData.mockReturnValueOnce(dataArray[1]);
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        dataToMeasure: dataArray[1],
        measureContainer: false,
        resizeDirection: 'grow',
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });
  });

  it('does not clear out the rendered contents when setting a new dataToMeasure', () => {
    const initialWidth = 50;
    const renderedData = { index: 4 };
    const resizeGroupProps = getRequiredResizeGroupProps();
    const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
    const getMeasuredElementWidthStub = jest.fn();
    getMeasuredElementWidthStub.mockReturnValue(100);

    // Set the initial window width
    getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

    // Pass in a state that reflects some rendered data
    const currentState: IResizeGroupState = {
      renderedData,
      dataToMeasure: { index: 8 },
      resizeDirection: 'grow',
    };

    resizeGroupProps.onReduceData.mockReturnValue({ index: 7 });

    const result = getNextResizeGroupState(resizeGroupProps, currentState, getMeasuredElementWidthStub, initialWidth);

    // Important to note that we do not start scaling from the initial data,
    // we continue from the last rendered data.
    expect(result).toEqual({
      renderedData,
      dataToMeasure: { index: 7 },
      measureContainer: false,
      resizeDirection: 'shrink',
    });
    expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(1);
  });

  it('does not render to the hidden div when there is no dataToMeasure', () => {
    const resizeGroupStateProvider = getNextResizeGroupStateProvider();

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement(undefined);

    expect(result).toEqual(false);
  });

  it('does render to the hidden div when there is dataToMeasure', () => {
    const resizeGroupStateProvider = getNextResizeGroupStateProvider();

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement({ index: 18 });

    expect(result).toEqual(true);
  });

  it('does not render to the hidden div when there is dataToMeasure that is in the cache', () => {
    const data = { index: 8, cacheKey: 'myCoolCacheKey' };
    const measurementCache = getMeasurementCache();
    measurementCache.addMeasurementToCache(data, 12);
    const resizeGroupStateProvider = getNextResizeGroupStateProvider(measurementCache);

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement(data);

    expect(result).toEqual(false);
  });

  it('it tries to measure smaller data when contents do not fit on initial measure and onGrowData is provided', () => {
    const props = {
      data: { scalingIndex: 8 },
      onReduceData: onReduceScalingData,
      onGrowData: onGrowScalingData,
      onRenderData: jest.fn(),
    };

    const stateProvider = getNextResizeGroupStateProvider();

    const initialState = stateProvider.getInitialResizeGroupState(props.data);

    const getElementToMeasureWidth = () => 100;
    const containerWidth = 75;

    const nextState = stateProvider.getNextState(props, initialState, getElementToMeasureWidth, containerWidth);

    expect(nextState!.dataToMeasure.scalingIndex).toEqual(7);
  });
});

describe('ResizeGroup forceLayoutUpdate and remeasure', () => {
  interface IItemsData {
    count: number;
    cacheKey?: string;
  }

  const fullData: IItemsData = { count: 5, cacheKey: 'items5' };
  const onReduceItems = (data: IItemsData): IItemsData | undefined =>
    data.count > 1 ? { count: data.count - 1, cacheKey: data.cacheKey && `items${data.count - 1}` } : undefined;
  const onGrowItems = (data: IItemsData): IItemsData | undefined =>
    data.count < 5 ? { count: data.count + 1, cacheKey: `items${data.count + 1}` } : undefined;
  const onRenderItems = (data: IItemsData) => <div data-item-count={data.count} />;
  const growCases: Array<[string, IResizeGroupProps['onGrowData']]> = [
    ['without onGrowData', undefined],
    ['with onGrowData', onGrowItems],
  ];

  // jsdom has no layout, so each test sets the width of one item and of the container.
  let itemWidth: number;
  let containerWidth: number;
  // How many times the data was measured.
  let measurements: number;
  const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

  beforeEach(() => {
    jest.useFakeTimers();
    itemWidth = 100;
    containerWidth = 500;
    measurements = 0;
    Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
      let width = 0;
      if (this.classList.contains('resizeGroupRoot')) {
        width = containerWidth;
      } else if (this.style.visibility === 'hidden') {
        // The div that the ResizeGroup renders data into to measure it. Every item has the same width.
        width = Number(this.querySelector('[data-item-count]')!.getAttribute('data-item-count')) * itemWidth;
        measurements++;
      }
      return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
    };
  });

  afterEach(() => {
    Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
    jest.useRealTimers();
  });

  // The number of items in the div that the ResizeGroup measures data in, or null when it measures nothing.
  const getMeasuredCount = () => {
    const item = document.querySelector('[style*="visibility: hidden"] [data-item-count]');
    return item && Number(item.getAttribute('data-item-count'));
  };

  // A measurement pass ends in a render that schedules the next pass, so run the timers until none are left.
  const runAllTimers = () => {
    for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
      act(() => {
        jest.runAllTimers();
      });
    }
    expect(jest.getTimerCount()).toBe(0);
    // No copy is left in a measuring div, and the content is not hidden.
    expect(getMeasuredCount()).toBeNull();
  };

  const renderResizeGroup = (props: Partial<IResizeGroupProps> = {}, settle: boolean = true) => {
    const componentRef = React.createRef<IResizeGroup>();
    const group = (data: IItemsData = fullData, moreProps: Partial<IResizeGroupProps> = {}) => (
      <ResizeGroup
        className="resizeGroupRoot"
        componentRef={componentRef}
        data={data}
        onReduceData={onReduceItems}
        onRenderData={onRenderItems}
        {...props}
        {...moreProps}
      />
    );
    const { container, rerender } = render(group());
    if (settle) {
      runAllTimers();
    }

    const getRenderedCount = () =>
      Number(
        getBySelector(container, '[data-automation-id="visibleContent"] [data-item-count]')!.getAttribute(
          'data-item-count',
        ),
      );
    const forceLayoutUpdate = () => {
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();
    };
    const resizeWindow = () => {
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
    };

    return {
      componentRef,
      getRenderedCount,
      forceLayoutUpdate,
      resizeWindow,
      rerenderWithData: (data: IItemsData) => rerender(group(data)),
      rerenderWithProps: (moreProps: Partial<IResizeGroupProps>) => rerender(group(fullData, moreProps)),
    };
  };

  it.each(growCases)(
    'fits the data again when forceLayoutUpdate is called after the content has become larger (%s)',
    (_name, onGrowData) => {
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(5);

      // Something other than the data makes every item wider, for example a style sheet.
      itemWidth = 150;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(3);
    },
  );

  it.each(growCases)(
    'fits the data again when forceLayoutUpdate is called after the content has become smaller (%s)',
    (_name, onGrowData) => {
      containerWidth = 300;
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(3);

      itemWidth = 50;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(5);
    },
  );

  it('only measures the available space when remeasure is called after the content has become larger', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // remeasure reads the size of the container and keeps the cached measurements, as it always has. Four items
    // were measured at 400px, so the wider container shows four, although the items have become wider too.
    containerWidth = 400;
    itemWidth = 150;
    measurements = 0;
    act(() => {
      componentRef.current!.remeasure();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(0);
  });

  it('starts over from the full data, the way new data is fit', () => {
    containerWidth = 300;
    const onGrowData = jest.fn(onGrowItems);
    const onReduceData = jest.fn(onReduceItems);
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData, onReduceData });
    expect(getRenderedCount()).toBe(3);

    // A wider container: the new fit measures the five items and then the four items, which fit.
    onGrowData.mockClear();
    onReduceData.mockClear();
    measurements = 0;
    containerWidth = 400;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(2);
    expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5]);
    // The items that come back do not go through onGrowData.
    expect(onGrowData).not.toHaveBeenCalled();

    // Narrower items: the five items fit, and onGrowData has no step above them.
    onReduceData.mockClear();
    itemWidth = 50;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(5);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([5]);
    expect(onReduceData).not.toHaveBeenCalled();
  });

  it('fits the data again from the full data when the data has no cacheKey', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ data: { count: 5 } });
    expect(getRenderedCount()).toBe(3);

    // Nothing is cached for this data. The items get narrower, and the new fit starts from the full data, so all
    // five items are shown again, which remeasure does not do for such data.
    measurements = 0;
    itemWidth = 60;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(5);
    expect(measurements).toBe(1);
  });

  it('fits data that onGrowData grows from the full data', () => {
    // The full data is the smallest step here: two items. onGrowData adds an item and never returns undefined.
    const twoItems: IItemsData = { count: 2, cacheKey: 'items2' };
    const onGrowData = (data: IItemsData): IItemsData => ({
      count: data.count + 1,
      cacheKey: `items${data.count + 1}`,
    });
    containerWidth = 550;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ data: twoItems, onGrowData });
    expect(getRenderedCount()).toBe(5);

    itemWidth = 150;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(3);
  });

  it('uses the measurements of the new fit for a new data object and for a window resize', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate, resizeWindow, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The items get wider. The new fit measures five, four, three and two items.
    itemWidth = 150;
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
    expect(measurements).toBe(4);

    // A parent such as CommandBar passes a new data object with the same cacheKey on every render. Its pass from the
    // full data finds every step in the cache.
    measurements = 0;
    rerenderWithData({ ...fullData });
    runAllTimers();
    expect(getRenderedCount()).toBe(2);
    expect(measurements).toBe(0);

    // So does the pass of a wider window.
    containerWidth = 450;
    resizeWindow();
    runAllTimers();
    expect(getRenderedCount()).toBe(3);
    expect(measurements).toBe(0);
  });

  it('fits the data again when forceLayoutUpdate is called together with a new data object', () => {
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
      rerenderWithData({ ...fullData });
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('fits the latest data when new data came just before the call', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // New data with four items starts a pass, and the application calls forceLayoutUpdate before the first frame of
    // that pass. The new fit measures the four items and then the three items.
    measurements = 0;
    rerenderWithData({ count: 4, cacheKey: 'otherItems4' });
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
    expect(measurements).toBe(2);
  });

  it('fits new data that the group gets in the same tick as the call', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The application provides new data and calls forceLayoutUpdate in the same handler. The frame of the render
    // that follows runs before React has handled the effect of the new data, as when a frame of the browser comes
    // first.
    const requestAnimationFrame = jest.spyOn(window, 'requestAnimationFrame').mockImplementationOnce(callback => {
      callback(0);
      return 0;
    });
    act(() => {
      rerenderWithData({ count: 2, cacheKey: 'otherItems2' });
      componentRef.current!.forceLayoutUpdate();
    });
    requestAnimationFrame.mockRestore();
    runAllTimers();

    expect(getRenderedCount()).toBe(2);
  });

  it('fits the data when forceLayoutUpdate is called after a first layout that had no size', () => {
    // The same as a ResizeGroup inside an element with display: none.
    itemWidth = 0;
    containerWidth = 0;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    itemWidth = 100;
    containerWidth = 300;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(3);
  });

  it('keeps the cached measurements when forceLayoutUpdate is called while the group has no size', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate, resizeWindow } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The same as an ancestor that got display: none after the first layout. Nothing is measured.
    itemWidth = 0;
    containerWidth = 0;
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);
    expect(measurements).toBe(0);

    // Shown again in a wider window. The cached measurements are still the real ones, so the resize needs none.
    itemWidth = 100;
    containerWidth = 400;
    resizeWindow();
    runAllTimers();
    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(0);
  });

  it('fits the data again when the group is shown after a fit that measured with no size', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, forceLayoutUpdate } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The items get wider, and forceLayoutUpdate starts a new fit, which measures the five items first.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(getMeasuredCount()).toBe(4);

    // Before that fit ends, the group loses its size, and the fit measures the four items as 0.
    itemWidth = 0;
    containerWidth = 0;
    runAllTimers();
    expect(getRenderedCount()).toBe(4);

    itemWidth = 150;
    containerWidth = 300;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
  });

  it.each(growCases)(
    'fits the data again in the direction of the latest render when a frame of an earlier render runs first (%s)',
    (_name, onGrowData) => {
      // Each item is 100px wide and 50px tall. The group is 300px wide in a row, and 300px tall in a column.
      let isVertical = false;
      Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
        let width = 0;
        let height = 0;
        if (this.classList.contains('resizeGroupRoot')) {
          width = isVertical ? 0 : 300;
          height = isVertical ? 300 : 0;
        } else if (this.style.visibility === 'hidden') {
          const count = Number(this.querySelector('[data-item-count]')!.getAttribute('data-item-count'));
          width = count * 100;
          height = count * 50;
        }
        return { width, height, top: 0, right: width, bottom: height, left: 0, x: 0, y: 0 } as DOMRect;
      };
      const { componentRef, getRenderedCount, rerenderWithProps } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(3);

      // A render in a row asks for a frame. Before that frame runs, the group becomes a column, and the
      // application calls forceLayoutUpdate. In a column the group has no width. A frame of the render in a row
      // would measure the width of the five items, 500px, where their height of 250px fits.
      rerenderWithProps({});
      isVertical = true;
      rerenderWithProps({ direction: ResizeGroupDirection.vertical });
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();

      expect(getRenderedCount()).toBe(5);
    },
  );

  it.each(growCases)(
    'starts over when forceLayoutUpdate is called while a measurement is under way (%s)',
    (_name, onGrowData) => {
      containerWidth = 300;
      const { componentRef, getRenderedCount, resizeWindow } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(3);

      // The window gets narrower than it has been before, so the pass of the resize measures the two items.
      containerWidth = 200;
      resizeWindow();
      for (let frame = 0; frame < 5 && getMeasuredCount() === null; frame++) {
        act(() => {
          jest.runOnlyPendingTimers();
        });
      }
      expect(getMeasuredCount()).toBe(2);

      measurements = 0;
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();

      expect(getRenderedCount()).toBe(2);
      // Five, four, three and two items.
      expect(measurements).toBe(4);
    },
  );

  it('does not measure for a frame that a render asked for before the call', () => {
    containerWidth = 300;
    const onGrowData = jest.fn(onGrowItems);
    const { componentRef, getRenderedCount, resizeWindow } = renderResizeGroup({ onGrowData });
    expect(getRenderedCount()).toBe(3);

    // The window gets wider, and the pass of the resize grows the data to the four items. They are in the cache, so
    // the render that follows does not put them in the measuring div.
    containerWidth = 400;
    resizeWindow();
    for (let frame = 0; frame < 5 && onGrowData.mock.calls.length === 0; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(onGrowData).toHaveBeenCalledTimes(1);
    expect(getMeasuredCount()).toBeNull();
    expect(getRenderedCount()).toBe(3);

    // The items get wider, and the application calls forceLayoutUpdate before the frame of that render runs, in the
    // same tick. That frame has nothing to measure the four items in.
    act(() => {
      itemWidth = 150;
      componentRef.current!.forceLayoutUpdate();
      jest.runOnlyPendingTimers();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(2);
  });

  it('starts over when a frame of the measurement under way runs right after the call', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, resizeWindow } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The window gets narrower than it has been before, so the pass of the resize measures the two items.
    containerWidth = 200;
    resizeWindow();
    for (let frame = 0; frame < 5 && getMeasuredCount() === null; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(getMeasuredCount()).toBe(2);

    // The items get narrower, and the application calls forceLayoutUpdate before the frame of that render runs, in
    // the same tick. The frame would end the pass with the two items, and all five fit now.
    act(() => {
      itemWidth = 40;
      componentRef.current!.forceLayoutUpdate();
      jest.runOnlyPendingTimers();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(5);
  });

  it('shows the content when forceLayoutUpdate is called before the frame that ends the first measurement', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup({}, false);

    act(() => {
      componentRef.current!.forceLayoutUpdate();
      jest.runOnlyPendingTimers();
    });
    // This also checks that the content is not left hidden.
    runAllTimers();

    expect(getRenderedCount()).toBe(5);
  });

  it('fits the data when forceLayoutUpdate is called in the frame that first shows the content', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup({}, false);

    act(() => {
      // The first measurement finds that all items fit. The items get wider before that result is rendered, and
      // forceLayoutUpdate lands in the same render, which still measures in the div of the first measurement.
      jest.runOnlyPendingTimers();
      itemWidth = 150;
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('fits the data once calls of forceLayoutUpdate in every frame have stopped', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    // Like an application that calls forceLayoutUpdate while the container is dragged narrower. Each call starts
    // the fit over.
    for (let frame = 1; frame <= 12; frame++) {
      containerWidth = 500 - 25 * frame;
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    runAllTimers();

    expect(getRenderedCount()).toBe(2);
  });

  it('settles when onReduceData calls forceLayoutUpdate of its own group', () => {
    containerWidth = 300;
    const componentRef = React.createRef<IResizeGroup>();
    const onReduceData = jest.fn((data: IItemsData) => {
      componentRef.current?.forceLayoutUpdate();
      return onReduceItems(data);
    });
    const { container } = render(
      <ResizeGroup
        className="resizeGroupRoot"
        componentRef={componentRef}
        data={fullData}
        onReduceData={onReduceData}
        onRenderData={onRenderItems}
      />,
    );
    // This also checks that no timer is left, so the group does not fit its data again without end.
    runAllTimers();

    expect(
      getBySelector(container, '[data-automation-id="visibleContent"] [data-item-count]')!.getAttribute(
        'data-item-count',
      ),
    ).toBe('3');
  });

  it('keeps a ref that the content sets only where MeasuredContext says that it is not measured', () => {
    const contentRef = React.createRef<HTMLDivElement>();
    const onRenderData = (data: IItemsData) => (
      <MeasuredContext.Consumer>
        {({ isMeasured }) => <div ref={isMeasured ? undefined : contentRef} data-item-count={data.count} />}
      </MeasuredContext.Consumer>
    );
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onRenderData });
    expect(getRenderedCount()).toBe(5);

    // The new fit measures the data in a hidden copy of the content, and removes that copy again.
    itemWidth = 150;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(3);
    expect(contentRef.current).toBe(document.querySelector('[data-automation-id="visibleContent"] [data-item-count]'));
  });
});
