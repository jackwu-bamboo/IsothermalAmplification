// utils/chart_utils.js

import * as echarts from '../ec-canvas/echarts'

let chart = null; // 将 chart 变量放在这里

export function initChart(canvas, width, height, dpr) {
    chart = echarts.init(canvas, null, {
        width: width,
        height: height,
        devicePixcelRatio: dpr
    });
    canvas.setChart(chart);
    let option = getOption();
    chart.setOption(option);
    return chart;  // 返回 chart 实例
}

export function getChartInstance() {  // 提供一个获取 chart 实例的函数
    return chart;
}

function getOption() {
    return {
        title: {
            text: 'FL Detection',
            top: '10%', // Adjust the percentage or pixel value as needed
            left: 'center',
            textStyle: {
                fontSize: 15
            }
        },
        grid: {
            top: '30%', // Adjust the percentage or pixel value as needed
            left: '3%',
            right: '4%',
            bottom: '15%',
            containLabel: true
        },
        legend: {
            data: ['Tube1', 'Tube2','Threshold']
        },
        xAxis: {
            type: 'category',
            name: 'Time (Minutes)',
            nameLocation: 'center',
            nameGap: '20',
            min: 'dataMin',
            max: 'dataMax'
        },
        yAxis: {
            type: 'value',
            name: 'Intensity',
            min: '0',
            max: '1500'
        },
        series: [
           
            {
                data: [
                  ],
                type: 'line',
                smooth: true,
                name: 'Tube1',
                symbol: 'none',

            },
            {
                data: [
                  ],
                type: 'line',
                smooth: true,
                name: 'Tube2',
                symbol: 'none',
            
            },
            {
                data: [ ],
                type: 'line',
                smooth: true,
                name: 'Tube3',
                symbol: 'none',
            },
            {
                data: [ ],
                type: 'line',
                smooth: true,
                name: 'Tube4',
                symbol: 'none',
            },
            { // This is the new series for the horizontal line
              type: 'line',
              data: [[0, 500], [40, 500]], // Adjust the x-coordinates (0, 100) to span your x-axis
              name: 'Threshold', // Name for legend
              smooth: false, // Don't smooth the horizontal line
              symbol: 'none', // Hide data points
              lineStyle: {
                  type: 'dashed', // Or 'solid'
                  color: 'Red'     // Customize line color
              }
          },
        ]
    };
}

export function updateChartData(ecData) {
    if (!chart) {
        console.error("Chart instance is not initialized!");
        return;
    }
    let options = getOption();
    const numSeries = 4;
    const groupedData = Array.from({ length: numSeries }, () => []);
    ecData.forEach((item, index) => {
        groupedData[index % numSeries].push(item);
    });
    
    for (let i = 0; i < numSeries; i++) {
        options.series[i].data = groupedData[i];
        console.log(groupedData[i]);
    }
    chart.setOption(options);
}


// 新增的函数，用于更新阈值线
export function updateThreshold(thresholdValue) {
  if (!chart) {
      console.error("Chart instance is not initialized!");
      return;
  }
  const option = chart.getOption(); // 获取当前配置项
  // 获取 x 轴的最小值和最大值，以便阈值线能横跨整个图表
  const xAxisMin = option.xAxis[0].min;
  const xAxisMax = option.xAxis[0].max;
  // 如果 x 轴的 min 和 max 是 'dataMin' 和 'dataMax'，我们需要获取实际的值
  let actualXAxisMin = xAxisMin;
  let actualXAxisMax = xAxisMax;
  // 更新阈值线的数据
  option.series[4].data = [[0, thresholdValue], [40, thresholdValue]];
  chart.setOption(option); // 应用更新后的配置项
}

