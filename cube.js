// cube.js — Cube class for CSE 160 Assignment 3
// Supports texture, color, and mixed modes via u_whichTexture uniform

class Cube {
  constructor() {
    this.color      = [1, 1, 1, 1];   // RGBA base color
    this.textureNum = 0;               // -2 = color, -1 = UV debug, 0 = tex0, 1 = tex1
    this.matrix     = new Matrix4();

    // Pre-baked vertex + UV arrays (12 triangles * 3 verts * 3 coords = 108 floats)
    // Each face has 2 triangles; UV spans [0,1]x[0,1] per face
    this._verts32 = new Float32Array([
      // Front  (z=1)
      0,0,1, 1,0,1, 1,1,1,
      0,0,1, 1,1,1, 0,1,1,
      // Back   (z=0)
      1,0,0, 0,0,0, 0,1,0,
      1,0,0, 0,1,0, 1,1,0,
      // Left   (x=0)
      0,0,0, 0,0,1, 0,1,1,
      0,0,0, 0,1,1, 0,1,0,
      // Right  (x=1)
      1,0,1, 1,0,0, 1,1,0,
      1,0,1, 1,1,0, 1,1,1,
      // Top    (y=1)
      0,1,1, 1,1,1, 1,1,0,
      0,1,1, 1,1,0, 0,1,0,
      // Bottom (y=0)
      0,0,0, 1,0,0, 1,0,1,
      0,0,0, 1,0,1, 0,0,1,
    ]);

    this._uvs32 = new Float32Array([
      // Front
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
      // Back
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
      // Left
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
      // Right
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
      // Top
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
      // Bottom
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1,
    ]);
  }

  render() {
    // Pass color
    gl.uniform4f(u_FragColor, this.color[0], this.color[1], this.color[2], this.color[3]);
    // Pass which texture mode
    gl.uniform1i(u_whichTexture, this.textureNum);
    // Pass model matrix
    gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);

    // ---- Vertex buffer ----
    if (!g_vertBuffer) {
      g_vertBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, g_vertBuffer);
      gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(a_Position);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, g_vertBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this._verts32, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(a_Position);

    // ---- UV buffer ----
    if (!g_uvBuffer) {
      g_uvBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, g_uvBuffer);
      gl.vertexAttribPointer(a_UV, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(a_UV);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, g_uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this._uvs32, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(a_UV, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(a_UV);

    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }
}
