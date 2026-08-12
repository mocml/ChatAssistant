import React, { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  RadialLinearScale,
  Filler,
  type ChartData,
  type ChartOptions
} from 'chart.js';
import { Bar, Line, Pie, Doughnut, Radar, PolarArea, Scatter, Bubble } from 'react-chartjs-2';
import { BarChart3, LineChart, PieChart, TrendingUp, TrendingDown, Target, AreaChart, CircleDot } from 'lucide-react';

// Register Chart.js modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  RadialLinearScale,
  Filler
);

interface ChatChartProps {
  value: string;
}

// Custom Premium Interactive SVG Candlestick Chart Component with 100% Robust Crash Protection
const CandlestickChart: React.FC<{ data: any; labels?: string[] }> = ({ data, labels }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const safeLabels = labels || [];
  const rawData = data?.datasets?.[0]?.data || [];

  if (rawData.length === 0) {
    return <div className="text-sm text-muted-foreground p-5 text-center w-full">Không có dữ liệu biểu đồ nến.</div>;
  }

  // Calculate min/max values for Y scaling with robust number checks
  let minVal = Infinity;
  let maxVal = -Infinity;

  rawData.forEach((item: any) => {
    if (item && typeof item.l === 'number' && typeof item.h === 'number') {
      if (item.l < minVal) minVal = item.l;
      if (item.h > maxVal) maxVal = item.h;
    }
  });

  if (minVal === Infinity || maxVal === -Infinity) {
    minVal = 0;
    maxVal = 100;
  }

  const range = maxVal - minVal;
  const padding = range === 0 ? 10 : range * 0.08;
  const minScale = minVal - padding;
  const maxScale = maxVal + padding;
  const scaleRange = maxScale - minScale <= 0 ? 1 : maxScale - minScale;

  const svgHeight = 200;
  const svgWidth = 500;
  const colWidth = svgWidth / rawData.length;
  const candleWidth = Math.max(4, colWidth * 0.55);

  const getY = (val: number) => {
    return svgHeight - ((val - minScale) / scaleRange) * svgHeight;
  };

  // Generate 4 clean Y axis ticks
  const ticks = [
    maxScale,
    maxScale - scaleRange * 0.33,
    maxScale - scaleRange * 0.66,
    minScale
  ];

  return (
    <div className="w-full flex flex-col relative h-full select-none justify-between">
      {/* Detailed hover header bar */}
      <div className="h-8 flex items-center justify-between px-1 text-[10px] sm:text-xs">
        {hoveredIndex !== null && rawData[hoveredIndex] &&
          typeof rawData[hoveredIndex].o === 'number' &&
          typeof rawData[hoveredIndex].h === 'number' &&
          typeof rawData[hoveredIndex].l === 'number' &&
          typeof rawData[hoveredIndex].c === 'number' ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-primary/95">
              <span className="font-semibold text-muted-foreground">{safeLabels[hoveredIndex] || `Phiên ${hoveredIndex + 1}`}:</span>
              <span><span className="text-muted-foreground mr-0.5">Mở:</span><span className="font-mono font-medium">{rawData[hoveredIndex].o}</span></span>
              <span><span className="text-emerald-500 font-semibold mr-0.5">Cao:</span><span className="font-mono font-medium">{rawData[hoveredIndex].h}</span></span>
              <span><span className="text-rose-500 font-semibold mr-0.5">Thấp:</span><span className="font-mono font-medium">{rawData[hoveredIndex].l}</span></span>
              <span><span className="text-muted-foreground mr-0.5">Đóng:</span><span className="font-mono font-medium">{rawData[hoveredIndex].c}</span></span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {rawData[hoveredIndex].c >= rawData[hoveredIndex].o ? (
                <span className="text-emerald-600 font-medium flex items-center gap-0.5 text-tiny sm:text-xs bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
                  <TrendingUp size={12} className="stroke-[2.5]" />
                  +{rawData[hoveredIndex].o !== 0 ? (((rawData[hoveredIndex].c - rawData[hoveredIndex].o) / rawData[hoveredIndex].o) * 100).toFixed(2) : '0.00'}%
                </span>
              ) : (
                <span className="text-rose-600 font-medium flex items-center gap-0.5 text-tiny sm:text-xs bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                  <TrendingDown size={12} className="stroke-[2.5]" />
                  {rawData[hoveredIndex].o !== 0 ? (((rawData[hoveredIndex].c - rawData[hoveredIndex].o) / rawData[hoveredIndex].o) * 100).toFixed(2) : '0.00'}%
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="text-muted-foreground italic text-tiny sm:text-xs flex items-center gap-1.5">
            💡 Di chuột lên các nến để xem chi tiết thông số mở/đóng/cao/thấp (OHLC)
          </div>
        )}
      </div>

      {/* SVG Canvas and Y Axis */}
      <div className="flex-1 flex w-full h-[200px] mt-1">
        {/* Y Axis Values */}
        <div className="w-11 sm:w-14 flex flex-col justify-between text-[9px] font-mono text-muted-foreground border-r border-border/20 pr-1.5 py-1">
          {ticks.map((tick, i) => (
            <div key={i} className="text-right select-none">{tick ? tick.toFixed(1) : '0.0'}</div>
          ))}
        </div>

        {/* SVG Drawing Area */}
        <div className="flex-1 relative overflow-hidden ml-1">
          <svg className="w-full h-full" viewBox={`0 0 ${svgWidth} ${svgHeight}`} preserveAspectRatio="none">
            {/* Grid Lines */}
            {ticks.map((tick, i) => {
              const y = getY(tick);
              return (
                <line
                  key={i}
                  x1="0"
                  y1={y}
                  x2={svgWidth}
                  y2={y}
                  stroke="rgba(0, 0, 0, 0.04)"
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* Draw Candles */}
            {rawData.map((item: any, i: number) => {
              if (!item ||
                typeof item.o !== 'number' ||
                typeof item.h !== 'number' ||
                typeof item.l !== 'number' ||
                typeof item.c !== 'number') {
                return null;
              }

              const x = i * colWidth + colWidth / 2;
              const yOpen = getY(item.o);
              const yClose = getY(item.c);
              const yHigh = getY(item.h);
              const yLow = getY(item.l);

              const isBullish = item.c >= item.o;
              const bodyY = Math.min(yOpen, yClose);
              const bodyHeight = Math.max(2.0, Math.abs(yOpen - yClose));

              const candleColor = isBullish ? '#10b981' : '#ef4444';
              const wickColor = isBullish ? '#059669' : '#dc2626';

              return (
                <g key={i} className="cursor-pointer">
                  {/* Shadow Line / Wick */}
                  <line
                    x1={x}
                    y1={yHigh}
                    x2={x}
                    y2={yLow}
                    stroke={wickColor}
                    strokeWidth="1.5"
                  />

                  {/* Body Bar */}
                  <rect
                    x={x - candleWidth / 2}
                    y={bodyY}
                    width={candleWidth}
                    height={bodyHeight}
                    fill={isBullish ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}
                    stroke={candleColor}
                    strokeWidth="1.5"
                    rx="1.5"
                  />

                  {/* Highlight bar on hover */}
                  {hoveredIndex === i && (
                    <rect
                      x={i * colWidth}
                      y="0"
                      width={colWidth}
                      height={svgHeight}
                      fill="rgba(99, 105, 115, 0.04)"
                    />
                  )}

                  {/* Hover target Area */}
                  <rect
                    x={i * colWidth}
                    y="0"
                    width={colWidth}
                    height={svgHeight}
                    fill="transparent"
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* X Axis labels */}
      <div className="w-full flex pl-11 sm:pl-14 border-t border-border/30 pt-1.5 text-[9px] text-muted-foreground select-none font-mono relative min-h-4">
        {safeLabels.map((label, i) => {
          const step = Math.ceil(safeLabels.length / 5);
          if (i % step !== 0 && i !== safeLabels.length - 1) return null;

          const percent = safeLabels.length <= 1 ? 50 : (i / (safeLabels.length - 1)) * 100;
          return (
            <div
              key={i}
              className="absolute transform -translate-x-1/2"
              style={{ left: `calc(${percent}% * (1 - 64px / 100%) + 64px)` }}
            >
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Stack-based LIFO JSON Repair Function to handle incomplete or truncated JSON from LLM streaming
const repairJson = (str: string): string => {
  let s = str.trim();

  if (s.endsWith(',')) {
    s = s.slice(0, -1).trim();
  }

  let insideString = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"' && (i === 0 || s[i - 1] !== '\\')) {
      insideString = !insideString;
    }
  }
  if (insideString) {
    s += '"';
  }

  s = s.replace(/,\s*([\]}])/g, '$1');

  const stack: string[] = [];
  insideString = false;
  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    if (char === '"' && (i === 0 || s[i - 1] !== '\\')) {
      insideString = !insideString;
    }
    if (!insideString) {
      if (char === '{') {
        stack.push('}');
      } else if (char === '[') {
        stack.push(']');
      } else if (char === '}' || char === ']') {
        if (stack.length > 0 && stack[stack.length - 1] === char) {
          stack.pop();
        } else {
          const index = stack.lastIndexOf(char);
          if (index !== -1) {
            stack.splice(index);
          }
        }
      }
    }
  }

  while (stack.length > 0) {
    s += stack.pop();
  }

  return s;
};

export const ChatChart: React.FC<ChatChartProps> = ({ value }) => {
  const parsedData = useMemo(() => {
    try {
      const cleaned = value.trim();
      const repaired = repairJson(cleaned);
      const parsed = JSON.parse(repaired);

      if (!parsed.type || !parsed.data) {
        return { error: 'Dữ liệu biểu đồ thiếu trường "type" hoặc "data".' };
      }

      // Modern premium color palettes
      const baseColors = [
        { border: '#636973', bg: 'rgba(99, 105, 115, 0.15)' }, // Secondary grey
        { border: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' }, // Emerald
        { border: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.15)' }, // Purple
        { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' }, // Amber
        { border: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)' }, // Blue
        { border: '#ec4899', bg: 'rgba(236, 72, 153, 0.15)' }  // Pink
      ];

      // Auto inject beautiful styling if datasets lack color
      const isArea = parsed.type.toLowerCase() === 'area';
      const isLineOrArea = parsed.type.toLowerCase() === 'line' || isArea;
      const isRadar = parsed.type.toLowerCase() === 'radar';
      const datasets = (parsed.data.datasets || []).map((ds: any, index: number) => {
        const color = baseColors[index % baseColors.length];
        return {
          backgroundColor: color.bg,
          borderColor: color.border,
          borderWidth: isRadar ? 1.3 : 2, // Thinner lines for Radar chart to look elegant
          pointBackgroundColor: color.border,
          pointBorderColor: '#ffffff',
          pointHoverBackgroundColor: '#ffffff',
          pointHoverBorderColor: color.border,
          pointRadius: isRadar ? 2.5 : 4, // Smaller nodes for Radar chart
          pointHoverRadius: isRadar ? 4.5 : 6,
          tension: isLineOrArea ? 0.35 : 0, // Smooth line curves ONLY for Line and Area charts (prevent bloating Radar charts)
          fill: isArea ? 'origin' : ds.fill, // Automatically fill if area chart
          ...ds
        };
      });

      // Default modern chart options
      const defaultOptions: ChartOptions<any> = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top' as const,
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              padding: 16,
              font: {
                family: "'Inter', sans-serif",
                size: 11,
                weight: '500'
              },
              usePointStyle: true,
              pointStyle: 'circle'
            }
          },
          tooltip: {
            backgroundColor: '#ffffff',
            titleColor: '#1c1917',
            bodyColor: '#44403c',
            borderColor: '#e4e4e7',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 12,
            boxWidth: 8,
            boxHeight: 8,
            usePointStyle: true,
            titleFont: {
              family: "'Inter', sans-serif",
              weight: '600',
              size: 12
            },
            bodyFont: {
              family: "'Inter', sans-serif",
              size: 11
            }
          }
        },
        scales: parsed.type === 'pie' || parsed.type === 'doughnut' || parsed.type === 'radar' || parsed.type === 'polarArea' || parsed.type === 'candlestick'
          ? undefined
          : {
            x: {
              grid: {
                display: false
              },
              ticks: {
                font: {
                  family: "'Inter', sans-serif",
                  size: 10
                }
              }
            },
            y: {
              grid: {
                color: 'rgba(0, 0, 0, 0.04)'
              },
              border: {
                dash: [4, 4]
              },
              ticks: {
                font: {
                  family: "'Inter', sans-serif",
                  size: 10
                }
              }
            }
          }
      };

      // Merge with custom options from AI
      const options = {
        ...defaultOptions,
        ...parsed.options,
        plugins: {
          ...defaultOptions.plugins,
          ...parsed.options?.plugins
        }
      };

      return {
        type: parsed.type.toLowerCase(),
        data: {
          ...parsed.data,
          datasets
        },
        options
      };

    } catch (err: any) {
      return { error: 'Không thể phân tích dữ liệu biểu đồ. Vui lòng kiểm tra định dạng JSON.', rawError: err.message };
    }
  }, [value]);

  if ('error' in parsedData) {
    return (
      <div className="my-3 p-4 border border-rose-200 bg-rose-50/50 rounded-2xl text-rose-700 text-xs">
        <p className="font-semibold mb-1 flex items-center gap-1.5 text-sm text-rose-800">
          ⚠️ Lỗi cấu hình biểu đồ
        </p>
        <p className="font-mono mb-2">{parsedData.error}</p>
        {parsedData.rawError && <p className="font-mono opacity-80">Chi tiết: {parsedData.rawError}</p>}
        <pre className="mt-3 p-3 bg-rose-100/50 rounded-xl font-mono text-tiny overflow-x-auto select-all max-h-40">{value}</pre>
      </div>
    );
  }

  const { type, data, options } = parsedData;

  const renderChart = () => {
    switch (type) {
      case 'bar':
        return <Bar data={data as ChartData<'bar'>} options={options} />;
      case 'line':
        return <Line data={data as ChartData<'line'>} options={options} />;
      case 'pie':
        return <Pie data={data as ChartData<'pie'>} options={options} />;
      case 'doughnut':
        return <Doughnut data={data as ChartData<'doughnut'>} options={options} />;
      case 'radar':
        return <Radar data={data as ChartData<'radar'>} options={options} />;
      case 'polararea':
        return <PolarArea data={data as ChartData<'polarArea'>} options={options} />;
      case 'candlestick':
        return <CandlestickChart data={data} labels={parsedData.data.labels} />;
      case 'scatter':
        return <Scatter data={data as ChartData<'scatter'>} options={options} />;
      case 'bubble':
        return <Bubble data={data as ChartData<'bubble'>} options={options} />;
      case 'area':
        return <Line data={data as ChartData<'line'>} options={options} />;
      default:
        return <div className="text-sm text-amber-600 font-medium p-4 text-center">Loại biểu đồ "{type}" chưa được hỗ trợ.</div>;
    }
  };

  const getChartIcon = () => {
    switch (type) {
      case 'line':
        return <LineChart className="size-4 text-secondary shrink-0" />;
      case 'pie':
      case 'doughnut':
        return <PieChart className="size-4 text-secondary shrink-0" />;
      case 'candlestick':
        return <TrendingUp className="size-4 text-secondary shrink-0" />;
      case 'scatter':
        return <Target className="size-4 text-secondary shrink-0" />;
      case 'area':
        return <AreaChart className="size-4 text-secondary shrink-0" />;
      case 'bubble':
        return <CircleDot className="size-4 text-secondary shrink-0" />;
      default:
        return <BarChart3 className="size-4 text-secondary shrink-0" />;
    }
  };

  return (
    <div className="my-3 bg-muted/30 border border-border/40 rounded-3xl overflow-hidden w-full transition-all duration-300">
      {/* Header bar */}
      <div className="flex items-center gap-2 px-5 py-3 border-b border-border/40 bg-muted/40 select-none text-xs font-semibold text-primary/80">
        {getChartIcon()}
        <span className="capitalize tracking-wide font-medium">Biểu đồ {type}</span>
      </div>
      {/* Chart wrapper with responsive height (larger for Radar chart) */}
      <div className={`p-5 w-full relative flex items-center justify-center ${type === 'radar' ? 'h-80 sm:h-[350px]' : 'h-76 sm:h-80'}`}>
        {renderChart()}
      </div>
    </div>
  );
};
