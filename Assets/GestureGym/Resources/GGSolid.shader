// Simple shaded solid colour for the 3D Peek-a-Boo Heist room.
// Lives in Resources so it is always included in WebGL builds (the Standard shader is stripped there).
Shader "GestureGym/Solid"
{
    Properties { _Color ("Color", Color) = (1,1,1,1) }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 _Color;
            struct v2f { float4 pos : SV_POSITION; float shade : TEXCOORD0; };
            v2f vert (appdata_base v)
            {
                v2f o;
                o.pos = UnityObjectToClipPos(v.vertex);
                float3 n = normalize(UnityObjectToWorldNormal(v.normal));
                float3 l = normalize(float3(-0.4, 0.8, -0.6));
                o.shade = 0.55 + 0.45 * abs(dot(n, l));
                return o;
            }
            fixed4 frag (v2f i) : SV_Target { return fixed4(_Color.rgb * i.shade, 1); }
            ENDCG
        }
    }
}
