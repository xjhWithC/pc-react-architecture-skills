/**
 * 后端契约类型（与 Java 模板一致；字段逐个对齐，别在这里"猜"字段名）。
 * 只依赖三样东西：统一返回体 / 分页约定 / 时间与金额格式。
 */

/** 统一返回体：HTTP 状态不作判断依据，只看 code（200 = 成功） */
export type BaseResult<T> = {
  code: number;
  msg: string;
  data: T;
};

/** 分页请求：page 从 1 开始，size 上限 100（超过由后端截断，mock 同口径） */
export type PageQuery = {
  page: number;
  size: number;
};

/** 分页返回：records 是当前页；时间字段一律 yyyy-MM-dd HH:mm:ss 字符串 */
export type PageResult<T> = {
  records: T[];
  total: number;
  page: number;
  size: number;
};
