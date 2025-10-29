import * as echarts from '../ec-canvas/echarts'
// 引入 exportCSVHandler 函数
import {exportCSVHandler }  from '../utils/export_excel'
import { queryChartExcelFiles,clearUserDataPath } from '../utils/export_excel'
import {initChart, getChartInstance, updateChartData,updateThreshold } from '../utils/chart_utils'

// let chart = null  //移除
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
    ControlButtonName: 'Start',
    ecData: [],
    ecTheshold: 500,
    chartFiles: [],
    isLoading: false, // 加载状态
    temperature: 37, // 初始温度
    batteryLevel: 50,
    Devlaser1Start: ["60", "05", "70","01", "FF", "00", "CF", "4B"],
    Devlaser1Stop: ["60", "05", "70","01", "00", "00", "8E", "BB"]

  },
  onReady: function () {
    // 获取 ECharts 实例 (延迟获取以确保 canvas 已经初始化)
    setTimeout(() => {
         // 绑定导出函数
      this.saveData = this.saveExcel.bind(this);
      updateChartData(this.data.ecData);
      // this.saveExportData = this.saveExportExcel.bind(this);
    }, 500); // 延迟，确保组件已初始化
  },
  onTemperatureChange: function(e) {
    this.setData({
      temperature: e.detail.value
    });
  },

  onThresholdChange: function(e) {
    const newThreshold = parseInt(e.detail.value);
    this.setData({
      ecTheshold:newThreshold
    })
    updateThreshold(newThreshold);
  },

  // 新的导出 CSV 数据函数
  saveExcel: function () {
      const chartInstance = getChartInstance();
      if (chartInstance) {
          exportCSVHandler(chartInstance);
          wx.showToast({
            title: 'Save Success',
            icon: 'none',
            duration: 2000
        });
      } else {
          wx.showToast({
              title: '图表未初始化',
              icon: 'none',
              duration: 2000
          });
      }
  },
 // 获取 Chart 数据文件
 getChartDataFiles() {
  this.setData({ isLoading: true });
  queryChartExcelFiles()
    .then(files => {
      this.setData({
        chartFiles: files,
        isLoading: false
      });
      wx.showToast({
        title: `找到 ${files.length} 个文件`,
        icon: 'none'
      });
    })
    .catch(err => {
      console.error('获取文件失败:', err);
      this.setData({ isLoading: false });
      wx.showToast({
        title: '获取文件失败',
        icon: 'none'
      });
    });
  },

    // 点击文件名打开文件
    openFile(e) {
      const filename = e.currentTarget.dataset.filename;
      const filePath = `${wx.env.USER_DATA_PATH}/${filename}`;
      wx.openDocument({
        filePath: filePath,
        fileType: 'xlsx',
        showMenu: true,
        success: () => console.log('打开文件成功'),
        fail: err => {
          console.error('打开文件失败:', err);
          wx.showToast({
            title: '打开文件失败',
            icon: 'none'
          });
        }
      });
    },

    startControlAndDataCollection() {
      //开始采集数据,开启激光，读取数据
      this.collectionInterval  = setInterval(() => {
        // 开启激光
        this.writeBLECharacteristicValue(this.data.Devlaser1Start);
        // 等待 500ms (或者你需要的时长)
        setTimeout(() => {
          // 读取数据 (你可能需要发送一个读取数据的命令)
          // 这里假设你有一个读取数据的函数 readDataFromDevice
          // this.readDataFromDevice();
          // 关闭激光
          this.writeBLECharacteristicValue(this.data.Devlaser1Stop);
        }, 1000);  // 等待500ms
      }, 15000); // 每隔(30秒) 重复一次 (这个时间可以根据需要调整)
    },
    stopControlAndDataCollection() {
      //停止采集数据
      clearInterval(this.collectionInterval);
    },
    newAssay(){
      if(this.data.ControlButtonName == 'Start'){
        //如果当前是Start,则修改名字为Stop
        this.setData({
          ControlButtonName: 'Stop' // 使用 setData 更新数据
        });
        //清空历史数据
        this.data.ecData = [];
        updateChartData(this.data.ecData);
       //开启循环控制和读取数据
        this.startControlAndDataCollection();
      }else{
        //如果当前是Stop,则修改名字为Start
        this.setData({
          ControlButtonName: 'Start' // 使用 setData 更新数据
        });
        //停止循环
        this.stopControlAndDataCollection();
      }
    },














  openBluetoothAdapter() {
    wx.openBluetoothAdapter({
      success: (res) => {
        console.log('openBluetoothAdapter success')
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
        console.log('startBluetoothDevicesDiscovery success')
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
        if (device.name.indexOf("BLE") == -1) {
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
            // this.writeBLECharacteristicValue(["60", "04", "07","01", "00", "01", "69", "0F"])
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
      //根据返回的不同的通讯协议执行不同的业务处理
      console.log('data ', ab2hex(characteristic.value))


      // let info = ab2str(characteristic.value)
      // if (info.indexOf('Intensity') != -1) {
      //   const newData = info.split(":")[1].split(",").map(Number);
      //   const updatedEcData = this.data.ecData.concat(newData);
      //   this.setData({ ecData: updatedEcData });
      //   console.log(this.data.ecData)
      //   updateChartData(this.data.ecData);
      // }
    })
  },
 
  writeBLECharacteristicValue(hexValues) {
    // hexValues: 一个包含16进制字符串的数组，例如 ["0A", "FF", "1B"]
    if (!hexValues || hexValues.length === 0) {
      console.warn("没有提供要发送的16进制数据。");
      return;
    }
    try {
      // 将16进制字符串数组转换为 ArrayBuffer
      const buffer = new ArrayBuffer(hexValues.length);
      const dataView = new DataView(buffer);
      for (let i = 0; i < hexValues.length; i++) {
        const hexString = hexValues[i];
        // 验证是否是有效的16进制字符串
        if (!/^[0-9A-Fa-f]{2}$/.test(hexString)) {
          console.error(`无效的16进制字符串: ${hexString}，已跳过。确保每个16进制值都是两个字符.`);
          return; // 或者可以选择跳过这个值，并继续发送其他的
        }
        const byteValue = parseInt(hexString, 16); // 将16进制字符串转换为整数
        dataView.setUint8(i, byteValue);
      }
      wx.writeBLECharacteristicValue({
        deviceId: this._deviceId,
        serviceId: this._serviceId,
        characteristicId: this._characteristicId,
        value: buffer,
        success: (res) => {
          console.log("writeBLECharacteristicValue success");
        },
        fail: (err) => {
          console.error("writeBLECharacteristicValue fail");
        },
      });
    } catch (error) {
      console.error("转换或发送16进制数据时发生错误:", error);
    }
  },
  closeBluetoothAdapter() {
    wx.closeBluetoothAdapter()
    this._discoveryStarted = false
  },
})
