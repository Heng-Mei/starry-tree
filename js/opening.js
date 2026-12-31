export const gold = 2.32, star = 3.12;
export const lettering = 3.26, duration = 4.6;

// R is the order of the strokes, G the distance travelled along each stroke.
export const strokes = `
  uniform sampler2D strokes;
  float loaded(vec4 mark, float at, float spread) {
    float age = time-at-spread*(mark.r+.31*mark.g);
    return smoothstep(0.,.014+.28*spread,age);
  }
  vec3 paintStroke(vec3 color, vec4 mark) {
    float dye = mark.r-.5, mass = mark.b-.5, slope = mark.a-.5;
    return color+(color+.12)*(.19*dye+.35*mass+.51*slope)+vec3(.027,.019,-.024)*dye;
  }
  vec3 overpaint(vec3 block, vec3 color, vec2 uv, float at) {
    vec4 middle = texture2D(strokes,uv*vec2(.32,.41));
    vec4 fine = texture2D(strokes,uv);
    vec3 body = mix(block,paintStroke(.52*block+.48*color,middle),.83*loaded(middle,at,.49));
    float load = loaded(fine,at+.48,.67)*(.63+.37*smoothstep(.13,.54,fine.b));
    return mix(body,paintStroke(color,fine),load);
  }
`;
