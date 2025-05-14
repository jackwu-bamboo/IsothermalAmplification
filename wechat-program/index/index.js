//import echart.js
import * as echarts from '..//ec-canvas/echarts'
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
        data: [],
        type: 'line',
        smooth: true,
        name: 'Tube1',
        symbol: 'none'
      },
      {
        data: [],
        type: 'line',
        smooth: true,
        name: 'Tube2',
        symbol: 'none'
      },
      {
        data: [],
        type: 'line',
        smooth: true,
        name: 'Tube3',
        symbol: 'none'
      },
      {
        data: [],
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
