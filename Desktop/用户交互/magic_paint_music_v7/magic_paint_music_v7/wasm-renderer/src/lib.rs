use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use web_sys::{console, WebGlRenderingContext, WebGlProgram, WebGlShader};
use serde::{Deserialize, Serialize};
use serde_wasm_bindgen::to_value;

// 导入JavaScript控制台宏
macro_rules! console_log {
    ($($t:tt)*) => (console::log_1(&format_args!($($t)*).to_string().into()))
}

macro_rules! console_error {
    ($($t:tt)*) => (console::error_1(&format_args!($($t)*).to_string().into()))
}

/// 时间点
#[derive(Debug, Clone, Serialize, Deserialize)]
#[wasm_bindgen]
pub struct TimedPoint {
    pub x: f64,
    pub y: f64,
    pub t: f64,
}

/// 线条数据
#[derive(Debug, Clone, Serialize, Deserialize)]
#[wasm_bindgen]
pub struct StrokeData {
    pub id: String,
    pub local_points: Vec<TimedPoint>,
    pub world_x: f64,
    pub world_y: f64,
    pub rotation: f64,
    pub stretch_factor: f64,
    pub stroke_width: f64,
}

/// 渲染指标
#[derive(Debug, Clone, Serialize, Deserialize)]
#[wasm_bindgen]
pub struct RenderMetrics {
    pub fps: f64,
    pub render_time: f64,
    pub triangulation_time: f64,
    pub stroke_count: usize,
    pub vertex_count: usize,
}

/// WASM渲染器
#[wasm_bindgen]
pub struct WasmRenderer {
    canvas_width: f64,
    canvas_height: f64,
    last_frame_time: f64,
    frame_count: usize,
}

#[wasm_bindgen]
impl WasmRenderer {
    /// 创建新的WASM渲染器
    #[wasm_bindgen(constructor)]
    pub fn new(canvas_width: f64, canvas_height: f64) -> Self {
        console_log!("WasmRenderer initialized: {}x{}", canvas_width, canvas_height);
        Self {
            canvas_width,
            canvas_height,
            last_frame_time: 0.0,
            frame_count: 0,
        }
    }

    /// 三角剖分线条
    ///
    /// 使用简化的算法将线条路径转换为三角形网格
    #[wasm_bindgen]
    pub fn triangulate_stroke(&self, stroke: &StrokeData, line_width: f64) -> Result<JsValue, JsValue> {
        let start_time = performance::now();

        if stroke.local_points.len() < 2 {
            return Err("Stroke must have at least 2 points".into());
        }

        let points = &stroke.local_points;
        let mut vertices: Vec<f32> = Vec::new();
        let mut indices: Vec<u16> = Vec::new();

        // 应用变换
        let cos_r = stroke.rotation.cos();
        let sin_r = stroke.rotation.sin();

        // 为每个点生成两个顶点（左和右）
        for i in 0..points.len() {
            let point = &points[i];
            let next_point = if i < points.len() - 1 {
                &points[i + 1]
            } else {
                &points[i - 1]
            };

            // 计算切线方向
            let dx = next_point.x - point.x;
            let dy = next_point.y - point.y;
            let length = (dx * dx + dy * dy).sqrt();

            let (nx, ny) = if length > 0.0001 {
                (-dy / length, dx / length)
            } else {
                (0.0, 1.0)
            };

            // 应用旋转
            let rotated_nx = nx * cos_r - ny * sin_r;
            let rotated_ny = nx * sin_r + ny * cos_r;

            // 应用缩放
            let scaled_nx = rotated_nx * stroke.stretch_factor;
            let scaled_ny = rotated_ny;

            // 计算世界坐标
            let world_x = point.x * stroke.stretch_factor * cos_r - point.y * sin_r + stroke.world_x;
            let world_y = point.x * stroke.stretch_factor * sin_r + point.y * cos_r + stroke.world_y;

            // 左顶点
            vertices.push((world_x + scaled_nx * line_width) as f32);
            vertices.push((world_y + scaled_ny * line_width) as f32);

            // 右顶点
            vertices.push((world_x - scaled_nx * line_width) as f32);
            vertices.push((world_y - scaled_ny * line_width) as f32);
        }

        // 生成三角形索引
        for i in 0..(points.len() - 1) as u16 {
            let base = i * 2;
            indices.push(base);
            indices.push(base + 1);
            indices.push(base + 2);
            indices.push(base + 1);
            indices.push(base + 3);
            indices.push(base + 2);
        }

        let triangulation_time = performance::now() - start_time;

        // 返回结果
        let result = js_sys::Object::new();
        let vertices_array = js_sys::Float32Array::from(&vertices[..]);
        let indices_array = js_sys::Uint16Array::from(&indices[..]);

        js_sys::Reflect::set(&result, &"vertices".into(), &vertices_array)?;
        js_sys::Reflect::set(&result, &"indices".into(), &indices_array)?;
        js_sys::Reflect::set(&result, &"triangulationTime".into(), &triangulation_time)?;

        Ok(result.into())
    }

    /// 批量三角剖分多个线条
    #[wasm_bindgen]
    pub fn triangulate_strokes(&self, strokes: Vec<StrokeData>, line_width: f64) -> Result<JsValue, JsValue> {
        let start_time = performance::now();
        let mut all_vertices: Vec<f32> = Vec::new();
        let mut all_indices: Vec<u16> = Vec::new();
        let mut vertex_offset: u16 = 0;

        for stroke in &strokes {
            match self.triangulate_stroke(stroke, line_width) {
                Ok(result) => {
                    let obj = result.dyn_into::<js_sys::Object>()?;
                    let vertices = js_sys::Reflect::get(&obj, &"vertices".into())?
                        .dyn_into::<js_sys::Float32Array>()?;
                    let indices = js_sys::Reflect::get(&obj, &"indices".into())?
                        .dyn_into::<js_sys::Uint16Array>()?;

                    // 添加顶点
                    for i in 0..vertices.length() {
                        all_vertices.push(vertices.get(i));
                    }

                    // 添加索引（偏移）
                    for i in 0..indices.length() {
                        all_indices.push(indices.get(i) + vertex_offset);
                    }

                    vertex_offset += (vertices.length() / 2) as u16;
                }
                Err(e) => {
                    console_error!("Failed to triangulate stroke {}: {:?}", stroke.id, e);
                }
            }
        }

        let render_time = performance::now() - start_time;

        // 计算FPS
        let now = performance::now();
        let fps = if self.last_frame_time > 0.0 {
            1000.0 / (now - self.last_frame_time)
        } else {
            0.0
        };
        self.last_frame_time = now;
        self.frame_count += 1;

        // 创建指标
        let metrics = RenderMetrics {
            fps,
            render_time,
            triangulation_time: render_time,
            stroke_count: strokes.len(),
            vertex_count: all_vertices.len() / 2,
        };

        // 返回结果
        let result = js_sys::Object::new();
        let vertices_array = js_sys::Float32Array::from(&all_vertices[..]);
        let indices_array = js_sys::Uint16Array::from(&all_indices[..]);
        let metrics_value = to_value(&metrics)?;

        js_sys::Reflect::set(&result, &"vertices".into(), &vertices_array)?;
        js_sys::Reflect::set(&result, &"indices".into(), &indices_array)?;
        js_sys::Reflect::set(&result, &"metrics".into(), &metrics_value)?;

        Ok(result.into())
    }

    /// 获取性能指标
    #[wasm_bindgen]
    pub fn get_metrics(&self) -> RenderMetrics {
        RenderMetrics {
            fps: 0.0,
            render_time: 0.0,
            triangulation_time: 0.0,
            stroke_count: 0,
            vertex_count: 0,
        }
    }

    /// 重置性能统计
    #[wasm_bindgen]
    pub fn reset_metrics(&mut self) {
        self.last_frame_time = 0.0;
        self.frame_count = 0;
    }
}

/// 获取当前时间（毫秒）
#[wasm_bindgen]
pub fn performance_now() -> f64 {
    web_sys::window()
        .expect("no global `window` exists")
        .performance()
        .expect("no performance")
        .now()
}

/// 性能API
#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = performance)]
    fn now() -> f64;
}