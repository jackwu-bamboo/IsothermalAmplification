// utils/export_excel.js

import XLSX from "../xlsx/xlsx.mini.min.js"; // 确保路径正确

// 函数：生成导出的 Excel 文件
export function exportCSVHandler(chartInstance,showFile = false) {  // 接收 chartInstance
  // 检查 chartInstance 是否有效
  console.log("chartInstance:", chartInstance);
  if (!chartInstance) {
    console.error("Chart instance is undefined or null!");
    wx.showToast({
      title: '图表未初始化，无法导出',
      icon: 'none',
      duration: 2000
    });
    return; // 提前退出函数，防止后续错误
  }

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

  // 生成文件名 (带时间戳)
  const now = new Date();
  const timestamp = `${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`;
  const tempFilePath = `${wx.env.USER_DATA_PATH}/chart_data_${timestamp}.xlsx`;

  // 写入文件
  fs.writeFile({
    filePath: tempFilePath,
    data: excelData,
    encoding: 'binary',
    success: res => {
      console.log('文件写入成功', res);
      if (showFile) {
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
      }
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

export function queryChartExcelFiles() {
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager();
    
    fs.readdir({
      dirPath: wx.env.USER_DATA_PATH,
      success: (res) => {
        // 过滤出以 chart 开头且以 .xlsx 结尾的文件
        const chartFiles = res.files.filter(file => 
          file.startsWith('chart_') && file.endsWith('.xlsx')
        );

        // 按文件名中的时间戳排序（最新生成的在前）
        const sortedFiles = chartFiles.sort((a, b) => {
          // 提取文件名中的 YYMMDD_HHMMSS 部分
          const timeStrA = a.split('_').slice(1).join('_').replace('.xlsx', '');
          const timeStrB = b.split('_').slice(1).join('_').replace('.xlsx', '');
          
          // 降序排列（最新的文件在前）
          return timeStrB.localeCompare(timeStrA);
        });
        resolve(sortedFiles);
      },
      fail: (err) => {
        console.error('读取文件列表失败', err);
        reject(err);
      }
    });
  });
}


export function clearUserDataPath() {
  const userDataPath = wx.env.USER_DATA_PATH;
  const wxFileSystemManager = wx.getFileSystemManager();
  return new Promise((resolve, reject) => {
    wxFileSystemManager.readdir({
      dirPath: userDataPath,
      success: function (res) {
        const files = res.files;
        if (files && files.length > 0) {
          const deletePromises = files.map(file => {
            return new Promise((resolveDelete, rejectDelete) => {
              const filePath = userDataPath + '/' + file;
              // 检查文件是否为 XLSX 文件 (大小写不敏感)
              if (filePath.toLowerCase().endsWith('.xlsx')) {
                wxFileSystemManager.unlink({
                  filePath: filePath,
                  success: function (res) {
                    console.log('XLSX 文件删除成功：', filePath);
                    resolveDelete();
                  },
                  fail: function (err) {
                    console.error('XLSX 文件删除失败：', filePath, err);
                    rejectDelete(err); // 拒绝 Promise
                  }
                });
              } else {
                console.log('跳过非 XLSX 文件：', filePath);
                resolveDelete(); // 跳过非 XLSX 文件，解决 Promise
              }
            });
          });

          Promise.all(deletePromises)
            .then(() => {
              console.log('USER_DATA_PATH 目录下的 XLSX 文件已删除');
              resolve(); // 所有文件删除成功，解决外部 Promise
            })
            .catch(err => {
              console.error('部分 XLSX 文件删除失败：', err);
              reject(err); // 部分文件删除失败，拒绝外部 Promise
            });
        } else {
          console.log('USER_DATA_PATH 目录为空');
          resolve(); // 目录为空，解决外部 Promise
        }
      },
      fail: function (err) {
        console.error('读取目录失败：', userDataPath, err);
        reject(err); // 读取目录失败，拒绝外部 Promise
      }
    });
  });
}

