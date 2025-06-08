//import echart.js
import * as echarts from '..//ec-canvas/echarts'
import XLSX from "../xlsx/xlsx.mini.min.js"; // 如果是本地文件
let chart = null

const app = getApp()
function inArray(arr, key, val) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i][key] === val) {
      return i;
    }
  }
  return -1;
}
// ArrayBuffer转16进度字符串示例
function ab2hex(buffer) {
  var hexArr = Array.prototype.map.call(
    new Uint8Array(buffer),
    function (bit) {
      return ('00' + bit.toString(16)).slice(-2)
    }
  )
  return hexArr.join('');
}
function ab2str(buffer) {
  let uint8Array = new Uint8Array(buffer);
  let str = '';
  for (let i = 0; i < uint8Array.length; i++) {
    let charCode = uint8Array[i];
    // Handle potential errors (bytes outside of basic ASCII range)
    try {
      str += String.fromCharCode(charCode);
    } catch (error) {
      console.warn(`Error converting byte ${charCode} to character:`, error);
      str += '?'; // or another replacement character
    }
  }
  return str;
}


Page({
  data: {
    devices: [],
    connected: false,
    chs: [],
    ec: {
      onInit: initChart
    },
    ecData: []

  },
  onReady: function () {
    // 获取 ECharts 实例 (延迟获取以确保 canvas 已经初始化)
    setTimeout(() => {
      const ecComponent = this.selectComponent('#mychart-dom'); // 获取 ec-canvas 组件实例
      if (ecComponent && ecComponent.getChart) {
        this.chart = ecComponent.getChart();
        // 绑定导出函数
        this.exportCSV = exportCSVHandler.bind(this);
      } else {
        console.error('ECharts 组件未正确初始化或 getChart 方法不存在');
        wx.showToast({
          title: '图表未初始化',
          icon: 'none',
          duration: 2000
        });
      }
    }, 500); // 延迟，确保组件已初始化
  },

  exportCSV: function () {
    // 实际调用 exportCSVHandler 的函数 (确保 this 指向 Page 实例)
    if (this.chart) {
      exportCSVHandler.call(this); // 使用 call 确保 this 指向 Page 实例
    } else {
      wx.showToast({
        title: '图表未初始化',
        icon: 'none',
        duration: 2000
      });
    }
  },

  openBluetoothAdapter() {
    wx.openBluetoothAdapter({
      success: (res) => {
        console.log('openBluetoothAdapter success', res)
        this.startBluetoothDevicesDiscovery()
      },
      fail: (res) => {
        if (res.errCode === 10001) {
          wx.onBluetoothAdapterStateChange(function (res) {
            console.log('onBluetoothAdapterStateChange', res)
            if (res.available) {
              this.startBluetoothDevicesDiscovery()
            }
          })
        }
      }
    })
  },
  getBluetoothAdapterState() {
    wx.getBluetoothAdapterState({
      success: (res) => {
        console.log('getBluetoothAdapterState', res)
        if (res.discovering) {
          this.onBluetoothDeviceFound()
        } else if (res.available) {
          this.startBluetoothDevicesDiscovery()
        }
      }
    })
  },
  startBluetoothDevicesDiscovery() {
    if (this._discoveryStarted) {
      return
    }
    this._discoveryStarted = true
    wx.startBluetoothDevicesDiscovery({
      allowDuplicatesKey: true,
      success: (res) => {
        console.log('startBluetoothDevicesDiscovery success', res)
        this.onBluetoothDeviceFound()
      },
    })
  },
  stopBluetoothDevicesDiscovery() {
    wx.stopBluetoothDevicesDiscovery()
  },
  onBluetoothDeviceFound() {
    wx.onBluetoothDeviceFound((res) => {
      res.devices.forEach(device => {
        if (!device.name && !device.localName) {
          return
        }
        //filter BLE device
        if(device.name.indexOf("BLE") == -1){
          return;
        }
        const foundDevices = this.data.devices
        const idx = inArray(foundDevices, 'deviceId', device.deviceId)
        const data = {}
        if (idx === -1) {
          data[`devices[${foundDevices.length}]`] = device
        } else {
          data[`devices[${idx}]`] = device
        }
        //有缺陷，后续需要解决如果有多个蓝牙的时候问题
        this.createBLEConnection(device.deviceId, device.name)
      })
    })
  },
  createBLEConnection(deviceId, name) {
    // const deviceId = deviceId
    this.stopBluetoothDevicesDiscovery()
    wx.createBLEConnection({
      deviceId,
      success: (res) => {
        this.setData({
          connected: true,
          name,
          deviceId,
        })
        this.getBLEDeviceServices(deviceId)
      }
    })
  },
  closeBLEConnection() {
    wx.closeBLEConnection({
      deviceId: this.data.deviceId
    })
    this.setData({
      connected: false,
      chs: [],
      canWrite: false,
    })
    this._discoveryStarted = false
    console.log('closeBLEConnection success')
  },
  getBLEDeviceServices(deviceId) {
    wx.getBLEDeviceServices({
      deviceId,
      success: (res) => {
        for (let i = 0; i < res.services.length; i++) {
          if (res.services[i].isPrimary) {
            this.getBLEDeviceCharacteristics(deviceId, res.services[i].uuid)
            return
          }
        }
      }
    })
  },
  getBLEDeviceCharacteristics(deviceId, serviceId) {
    wx.getBLEDeviceCharacteristics({
      deviceId,
      serviceId,
      success: (res) => {
        console.log('getBLEDeviceCharacteristics success', res.characteristics)
        for (let i = 0; i < res.characteristics.length; i++) {
          let item = res.characteristics[i]
          if (item.properties.read) {
            wx.readBLECharacteristicValue({
              deviceId,
              serviceId,
              characteristicId: item.uuid,
            })
          }
          if (item.properties.write) {
            this.setData({
              canWrite: true
            })
            this._deviceId = deviceId
            this._serviceId = serviceId
            this._characteristicId = item.uuid
            this.writeBLECharacteristicValue()
          }
          if (item.properties.notify || item.properties.indicate) {
            wx.notifyBLECharacteristicValueChange({
              deviceId,
              serviceId,
              characteristicId: item.uuid,
              state: true,
            })
          }
        }
      },
      fail(res) {
        console.error('getBLEDeviceCharacteristics', res)
      }
    })
    // 操作之前先监听，保证第一时间获取数据
    wx.onBLECharacteristicValueChange((characteristic) => {
      const idx = inArray(this.data.chs, 'uuid', characteristic.characteristicId)
      const data = {}
      if (idx === -1) {
        data[`chs[${this.data.chs.length}]`] = {
          uuid: characteristic.characteristicId,
          value: ab2hex(characteristic.value)
        }
      } else {
        data[`chs[${idx}]`] = {
          uuid: characteristic.characteristicId,
          value: ab2hex(characteristic.value)
        }
      }
      console.log('data ', ab2str(characteristic.value))
      let info = ab2str(characteristic.value)
      if(info.indexOf('Intensity') != -1){
        const newData = info.split(":")[1].split(",").map(Number);
        const updatedEcData = this.data.ecData.concat(newData);
        this.setData({ ecData: updatedEcData });
        console.log(this.data.ecData)
        let options = getOption()
        const numSeries = 4
        const groupedData = Array.from({ length: numSeries }, () => []);
        this.data.ecData.forEach((item, index) => {
          groupedData[index % numSeries].push(item);
        });
        for (let i = 0; i < numSeries; i++) {
          options.series[i].data = groupedData[i];
      }
        chart.setOption(options)
      }
    })
  },
  writeBLECharacteristicValue() {
    // 向蓝牙设备发送一个0x00的16进制数据
    let buffer = new ArrayBuffer(1)
    let dataView = new DataView(buffer)
    dataView.setUint8(0, Math.random() * 255 | 0)
    wx.writeBLECharacteristicValue({
      deviceId: this._deviceId,
      serviceId: this._serviceId,
      characteristicId: this._characteristicId,
      value: buffer,
    })
  },
  closeBluetoothAdapter() {
    wx.closeBluetoothAdapter()
    this._discoveryStarted = false
  },
})

function initChart(canvas, width,height,dpr){
  chart = echarts.init(canvas,null, {
    width:width,
    height:height,
    devicePixcelRatio:dpr
  })
  canvas.setChart(chart)
  let option= getOption()
  chart.setOption(option)
  return chart
}

// 自定义导出CSV功能
function exportCSVHandler() {
  // 获取图表实例 (直接使用 chart)
  const chartInstance = this.chart;

  // 检查 chartInstance 是否有效
  console.log("chartInstance:", chartInstance);

  // 获取图表数据系列
  const seriesData = chartInstance.getOption().series;

  // 检查 seriesData 是否有效
  console.log("seriesData:", seriesData);
  if (!seriesData) {
    console.error("seriesData is undefined or null!");
    wx.showToast({
      title: '数据为空，无法导出',
      icon: 'none',
      duration: 2000
    });
    return; // 提前退出函数，防止后续错误
  }

  // 过滤出 name 包含 "Tube" 的 series
  const tubeSeries = seriesData.filter(series => series.name && series.name.includes("Tube"));

  // 初始化数据数组
  const expData = [];
  
  // 添加表头行
  const headerRow = ['Index']; // 使用Index作为第一列
  tubeSeries.forEach(series => {
    headerRow.push(series.name);
  });
  expData.push(headerRow);
  
  // 获取series中数据长度最长的
  let maxLength = 0;
  tubeSeries.forEach(series => {
    if (series.data && series.data.length > maxLength) {
      maxLength = series.data.length;
    }
  });
  
  // 添加数据行
  for (let i = 0; i < maxLength; i++) {
    const dataRow = [i + 1]; // 使用Index，从1开始
    
    tubeSeries.forEach(series => {
      if (series.data && series.data[i] !== undefined) {
        dataRow.push(series.data[i]);
      } else {
        dataRow.push(null); // 如果数据不存在填入null
      }
    });
    
    expData.push(dataRow);
  }
  console.log(expData);
  
  // 2. 创建工作簿 (假设 XLSX.utils.book_new 存在)
  const workbook = XLSX.utils.book_new();
  // 3. 创建工作表 (假设 XLSX.utils.json_to_sheet 存在)
  const worksheet = XLSX.utils.aoa_to_sheet(expData);
  // 4. 添加工作表 (假设 XLSX.utils.book_append_sheet 存在)
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
  // 5. 生成 Excel 数据 (假设 XLSX.write 存在，并且可以生成 ArrayBuffer)
  // 注意: 你可能需要修改 XLSX.write 函数，使其返回 ArrayBuffer 或 base64 字符串
  const excelData = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }); // 或 type: 'base64'

  // 获取文件系统管理器
  const fs = wx.getFileSystemManager();
  // console.log(excelData);

  // 生成文件
const now = new Date();
const timestamp = `${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`;

const tempFilePath = `${wx.env.USER_DATA_PATH}/chart_data_${timestamp}.xlsx`;
  // 写入文件
  fs.writeFile({
    filePath: tempFilePath,
    data: excelData,
    encoding: 'binary',
    success: res => {
      console.log('文件写入成功', res);
      fs.access({
        path: tempFilePath,
        success: () => {
          wx.openDocument({
            filePath: tempFilePath,
            fileType: 'xlsx',
            showMenu: true,
            success: res => console.log('打开成功'),
            fail: err => console.error('打开失败', err)
          });
        },
        fail: () => console.error('文件不存在')
      });
    },
    fail: err => {
      console.error('文件写入失败', err);
      wx.showToast({
        title: '导出失败',
        icon: 'none',
        duration: 2000
      });
    }
  });
}



function getOption(){
  return {
    title: {
      text: 'FL Detection',
      top: '10%' ,// Adjust the percentage or pixel value as needed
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
      data: ['Tube1', 'Tube2', 'Tube3', 'Tube4','Threshold']
    },
    xAxis: {
      type: 'category',
      name: 'Events',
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
        data: [100,100,120,130],
        type: 'line',
        smooth: true,
        name: 'Tube1',
        symbol: 'none'
      },
      {
        data: [200,200,200,210],
        type: 'line',
        smooth: true,
        name: 'Tube2',
        symbol: 'none'
      },
      {
        data: [300,300,400,410],
        type: 'line',
        smooth: true,
        name: 'Tube3',
        symbol: 'none'
      },
      {
        data: [400,400,700,800],
        type: 'line',
        smooth: true,
        name: 'Tube4',
        symbol: 'none'
      },
      { // This is the new series for the horizontal line
        type: 'line',
        data: [[0, 500], [100,500]], // Adjust the x-coordinates (0, 100) to span your x-axis
        name: 'Threshold', // Name for legend
        smooth: false, // Don't smooth the horizontal line
        symbol: 'none', // Hide data points
        lineStyle: {
          type: 'dashed', // Or 'solid'
          color: 'red'     // Customize line color
        }
      }
    ]
  }
}
