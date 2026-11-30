import { Flex, Spin } from 'antd';

type LoadingProps = {
  tip?: string;
  /** 用 CSS 变量/百分比，不写死业务尺寸 */
  minHeight?: string;
};

/** 加载态：骨架/转圈二选一，本骨架统一用居中 Spin；页面不要自己写 loading 三元组 */
export function Loading({ tip = '加载中…', minHeight = '40vh' }: LoadingProps) {
  return (
    <Flex vertical align="center" justify="center" gap="middle" style={{ minHeight }}>
      <Spin size="large" />
      <span>{tip}</span>
    </Flex>
  );
}
