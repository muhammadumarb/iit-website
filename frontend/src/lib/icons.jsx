import {
  FaCode, FaPython, FaNetworkWired, FaRobot, FaShieldAlt, FaMobileAlt, FaFileExcel, FaPaintBrush,
  FaMicrochip, FaDatabase, FaBullhorn, FaPenNib, FaVideo, FaLaptopCode, FaBookOpen, FaCamera, FaChartLine, FaCloud,
} from 'react-icons/fa'

// Courses and events store the icon as a name. Admins pick one from this list.
export const iconMap = {
  FaCode, FaPython, FaNetworkWired, FaRobot, FaShieldAlt, FaMobileAlt, FaFileExcel, FaPaintBrush,
  FaMicrochip, FaDatabase, FaBullhorn, FaPenNib, FaVideo, FaLaptopCode, FaBookOpen, FaCamera, FaChartLine, FaCloud,
}

export const iconNames = Object.keys(iconMap)

export const getIcon = (name) => iconMap[name] || FaCode
